"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Undo2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { TutorialTip } from "@/components/ui/tutorial";
import { ProductCard, getStockStatus, type StockProduct } from "@/components/stock/product-card";
import { QuickProductModal, type QuickProductInput } from "@/components/stock/quick-product-modal";
import { friendlyError } from "@/lib/friendly-error";
import { moneyFormatter } from "@/lib/format";

// 9 = 3 filas de 3 en desktop. Con 10 quedaba una tarjeta sola abajo.
const STOCK_ITEMS_PER_PAGE = 9;

type ProductSupplier = { supplierId: string; supplierName: string; unitPrice: number; minOrderQty: number };
type Product = StockProduct & { suppliers: ProductSupplier[] };
type SupplierOption = { id: string; name: string };
type ImportRecord = Record<string, string>;
type ImportResult = { created: number; total: number; errors?: string[] };

type ProductForm = {
  name: string;
  currentStock: string;
  minStock: string;
  costPrice: string;
  sellingPrice: string;
  category: string;
  isActive: boolean;
};

const emptyForm: ProductForm = {
  name: "",
  currentStock: "0",
  minStock: "10",
  costPrice: "0",
  sellingPrice: "0",
  category: "",
  isActive: true,
};

const normalize = (value: string) =>
  value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const recordValue = (record: ImportRecord, ...keys: string[]) => {
  for (const key of keys) {
    const found = record[key];
    if (found !== undefined && String(found).trim() !== "") return String(found).trim();
  }
  return "";
};

/** CSV con comillas, comas dentro y saltos de línea. */
function parseCsv(text: string): ImportRecord[] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (char === '"') {
      if (quoted && clean[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim()); cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell.trim()); cell = "";
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2) return [];

  const header = rows[0].map(normalize);
  return rows.slice(1).map((values) => {
    const record: ImportRecord = {};
    header.forEach((key, index) => { record[key] = values[index] ?? ""; });
    return record;
  });
}

const TEMPLATE = "nombre,stock,precio\nCafé Brasil 1 kg,100,11800\nLeche entera 1 L,60,1500";

export default function ProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [adjusting, setAdjusting] = useState<Record<string, boolean>>({});
  const [lastCreated, setLastCreated] = useState<{ id: string; name: string } | null>(null);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "attention" | "out" | "ok" | "still">("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [totalServer, setTotalServer] = useState(0);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>(null);

  // Importación
  const [importText, setImportText] = useState("");
  const [importRecords, setImportRecords] = useState<ImportRecord[]>([]);
  const [importStep, setImportStep] = useState<"idle" | "preview" | "importing" | "done">("idle");
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const fetchData = useCallback(async (searchTerm?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "500" });
      if (searchTerm) params.set("search", searchTerm);
      const [prodRes, supRes] = await Promise.all([
        fetch(`/api/dashboard/products?${params.toString()}`),
        fetch("/api/dashboard/suppliers"),
      ]);
      if (prodRes.ok) {
        const data = await prodRes.json();
        setProducts(data.products ?? []);
        setTotalServer(data.total ?? 0);
      } else {
        const data = await prodRes.json().catch(() => ({}));
        toast(friendlyError(data.error, "No se pudo cargar tu stock."), "error");
      }
      if (supRes?.ok) setSuppliers((await supRes.json()).suppliers ?? []);
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setPage(1);
      fetchData(search);
    }, 300);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [search, fetchData]);

  const filtered = products.filter((product) => {
    const status = getStockStatus(product);
    const matchesCategory = filterCategory === "all" || (product.category ?? "Sin categoría") === filterCategory;
    const matchesStock =
      stockFilter === "all" ||
      (stockFilter === "attention" && (status === "out" || status === "critical" || status === "low")) ||
      (stockFilter === "out" && status === "out") ||
      (stockFilter === "ok" && status === "ok") ||
      (stockFilter === "still" && (product.burnRate ?? 0) === 0);
    return matchesCategory && matchesStock;
  });
  const categories = [...new Set(products.map((p) => p.category ?? "Sin categoría"))].sort((a, b) => a.localeCompare(b, "es"));
  const attentionCount = products.filter((p) => ["out", "critical", "low"].includes(getStockStatus(p))).length;
  const outCount = products.filter((p) => p.currentStock <= 0).length;
  const hasFilters = stockFilter !== "all" || filterCategory !== "all";
  const totalPages = Math.max(1, Math.ceil((hasFilters || search ? filtered.length : totalServer) / STOCK_ITEMS_PER_PAGE));
  const visibleProducts = filtered.slice((page - 1) * STOCK_ITEMS_PER_PAGE, page * STOCK_ITEMS_PER_PAGE);

  const adjustStock = async (product: Product, delta: number) => {
    const previous = product.currentStock;
    const next = Math.max(0, previous + delta);
    if (next === previous) return;
    setAdjusting((prev) => ({ ...prev, [product.id]: true }));
    setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, currentStock: next } : p)));
    try {
      const res = await fetch(`/api/dashboard/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentStock: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(friendlyError(data.error, "No se pudo actualizar el stock."));
      toast(`Listo, ahora hay ${next} unidades de ${product.name}.`, "success", {
        label: "Deshacer",
        onClick: () => {
          setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, currentStock: previous } : p)));
          void fetch(`/api/dashboard/products/${product.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentStock: previous }),
          }).then(() => fetchData(search));
        },
      });
    } catch (error) {
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, currentStock: previous } : p)));
      toast(friendlyError(error, "No se pudo actualizar el stock."), "error");
    } finally {
      setAdjusting((prev) => ({ ...prev, [product.id]: false }));
    }
  };

  const handleQuickSubmit = async (input: QuickProductInput) => {
    const payload: Record<string, unknown> = {
      name: input.name,
      imageUrl: input.imageUrl,
      currentStock: input.currentStock,
      minStock: input.minStock,
      costPrice: input.costPrice,
      sellingPrice: input.sellingPrice,
      category: input.category,
      isActive: true,
    };
    if (input.barcode) payload.sku = input.barcode;
    if (input.supplierId && input.catalogUnitPrice) {
      payload.supplierId = input.supplierId;
      payload.catalogUnitPrice = Number(input.catalogUnitPrice);
      payload.catalogMinQty = Number(input.catalogMinQty) || 1;
    }
    const res = await fetch("/api/dashboard/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(friendlyError(data.error, "No se pudo agregar el producto."));
    setShowQuickModal(false);
    setLastCreated({ id: data.id, name: input.name });
    setSearch("");
    setStockFilter("all");
    setFilterCategory("all");
    setPage(1);
    await fetchData();
    toast("Listo, ya lo agregué a tu stock.", "success");
  };

  const undoCreate = async () => {
    if (!lastCreated) return;
    const created = lastCreated;
    setLastCreated(null);
    try {
      await fetch(`/api/dashboard/products/${created.id}`, { method: "DELETE" });
      toast("Sacé ese producto de tu stock.", "success");
      fetchData(search);
    } catch {
      toast(friendlyError("error de conexión"), "error");
    }
  };

  const viewCreated = () => {
    setSearch("");
    setStockFilter("all");
    setTimeout(() => {
      document.getElementById(`producto-${lastCreated?.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      currentStock: String(product.currentStock),
      minStock: String(product.minStock),
      costPrice: String(product.costPrice),
      sellingPrice: String(product.sellingPrice),
      category: product.category ?? "",
      isActive: product.isActive,
    });
    setFormErrors({});
  };

  const saveEdit = async () => {
    const errors: Record<string, string> = {};
    if (!form.name.trim()) errors.name = "Escribí el nombre del producto.";
    if (!Number.isFinite(Number(form.currentStock)) || Number(form.currentStock) < 0) errors.currentStock = "Poné cuántas unidades hay (0 o más).";
    if (!Number.isFinite(Number(form.sellingPrice)) || Number(form.sellingPrice) < 0) errors.sellingPrice = "Poné un precio de venta (0 o más).";
    setFormErrors(errors);
    if (Object.keys(errors).length > 0 || !editingProduct) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/dashboard/products/${editingProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          currentStock: Number(form.currentStock),
          minStock: Number(form.minStock),
          costPrice: Number(form.costPrice),
          sellingPrice: Number(form.sellingPrice),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(friendlyError(data.error, "No se pudo guardar el producto."));
      setEditingProduct(null);
      toast("Listo, guardé los cambios.", "success");
      fetchData(search);
    } catch (error) {
      const message = friendlyError(error, "No se pudo guardar el producto.");
      setFormErrors({ general: message });
      toast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (product: Product) => {
    try {
      const res = await fetch(`/api/dashboard/products/${product.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(friendlyError(data.error, "No se pudo borrar el producto."));
      }
      toast("Producto borrado", "success", {
        label: "Deshacer",
        onClick: async () => {
          await fetch("/api/dashboard/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: product.name,
              sku: product.sku,
              description: product.description ?? "",
              imageUrl: product.imageUrl ?? null,
              currentStock: product.currentStock,
              minStock: product.minStock,
              costPrice: product.costPrice,
              sellingPrice: product.sellingPrice,
              category: product.category ?? "",
              isActive: product.isActive,
            }),
          });
          fetchData(search);
        },
      });
      fetchData(search);
    } catch (error) {
      toast(friendlyError(error, "No se pudo borrar el producto."), "error");
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob(["\uFEFF" + TEMPLATE], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla-productos.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const prepareImport = (records: ImportRecord[]) => {
    const clean = records.filter((record) => Object.values(record).some((value) => String(value).trim() !== ""));
    if (clean.length === 0) {
      setImportResult({ created: 0, total: 0, errors: ["No encontré productos en el archivo. Revisá que tenga una fila por producto."] });
      setImportStep("done");
      return;
    }
    setImportRecords(clean);
    setImportResult(null);
    setImportStep("preview");
  };

  const importFromFile = async (event: React.ChangeEvent<HTMLInputElement>, excel: boolean) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (excel) {
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
        const records = rows.map((row) => {
          const record: ImportRecord = {};
          Object.entries(row).forEach(([key, value]) => { record[normalize(key)] = String(value ?? "").trim(); });
          return record;
        });
        prepareImport(records);
      } else {
        const text = await file.text();
        setImportText(text);
        prepareImport(parseCsv(text));
      }
    } catch {
      setImportResult({ created: 0, total: 0, errors: ["No pude leer el archivo. Probá guardarlo como CSV o Excel."] });
      setImportStep("done");
    }
    event.target.value = "";
  };

  const runImport = async () => {
    setImportStep("importing");
    setImportProgress(0);
    let created = 0;
    const errors: string[] = [];
    const batchSize = 50;
    const batches: ImportRecord[][] = [];
    for (let i = 0; i < importRecords.length; i += batchSize) batches.push(importRecords.slice(i, i + batchSize));

    for (let i = 0; i < batches.length; i++) {
      try {
        const res = await fetch("/api/dashboard/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "products", records: batches[i] }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(friendlyError(data.error, "No se pudo importar este grupo."));
        created += data.created ?? 0;
        if (Array.isArray(data.errors)) errors.push(...data.errors);
      } catch (error) {
        errors.push(friendlyError(error, "No se pudo importar este grupo."));
      }
      setImportProgress(Math.round(((i + 1) / batches.length) * 100));
    }
    setImportResult({ created, total: importRecords.length, errors: errors.length ? errors : undefined });
    setImportStep("done");
    if (created > 0) {
      setSearch("");
      fetchData();
      toast(`Se agregaron ${created} productos.`, "success");
    }
  };

  const exportProducts = async (format: "csv" | "excel") => {
    const res = await fetch(`/api/dashboard/products?limit=500`);
    const data = res.ok ? await res.json() : { products: [] };
    const headers = ["Nombre", "Stock", "Precio", "Categoría", "Mínimo", "Costo"];
    const rows = (data.products as Product[]).map((p) => [
      p.name, p.currentStock, p.sellingPrice, p.category ?? "", p.minStock, p.costPrice,
    ]);
    if (format === "excel") {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Mi stock");
      XLSX.writeFile(wb, `mi-stock_${new Date().toISOString().slice(0, 10)}.xlsx`);
      return;
    }
    const csv = [headers.join(","), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mi-stock_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="page-title text-3xl font-extrabold tracking-tight sm:text-4xl">Mi stock</h1>
          <p className="mt-1 text-base text-muted-foreground">
            Todo lo que tenés para vender, en un solo lugar.
          </p>
        </div>
        <Button
          className="h-12 px-6 text-base"
          onClick={() => setShowQuickModal(true)}
        >
          <Plus className="h-5 w-5" /> Agregar producto
        </Button>
      </header>

      <TutorialTip step="stock-intro" title="Cargar un producto es fácil">
        Poné el nombre, cuántas unidades tenés y el precio. Si te equivocaste, podés deshacer.
      </TutorialTip>

      {lastCreated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-success/30 bg-success-light/60 p-4">
          <p className="flex items-center gap-2 font-bold text-success">
            <CheckCircle2 className="h-5 w-5" /> Listo, ya lo agregué a tu stock.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" className="h-10" onClick={viewCreated}>Ver en mi stock</Button>
            <Button variant="ghost" className="h-10" onClick={undoCreate}>
              <Undo2 className="h-4 w-4" /> Deshacer
            </Button>
          </div>
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Resumen de tu stock">
        <button
          onClick={() => { setStockFilter("all"); setPage(1); }}
          className={`rounded-2xl border bg-card p-4 text-left transition hover:shadow-md ${stockFilter === "all" ? "border-primary" : "border-border/60"}`}
        >
          <p className="text-sm text-muted-foreground">Productos</p>
          <p className="mt-1 text-3xl font-extrabold">{products.length}</p>
          <p className="text-xs text-muted-foreground">en tu lista</p>
        </button>
        <button
          onClick={() => { setStockFilter("attention"); setPage(1); }}
          className={`rounded-2xl border bg-card p-4 text-left transition hover:shadow-md ${stockFilter === "attention" ? "border-warning" : "border-border/60"}`}
        >
          <p className="text-sm text-muted-foreground">Necesitan atención</p>
          <p className="mt-1 text-3xl font-extrabold text-warning">{attentionCount}</p>
          <p className="text-xs text-muted-foreground">pocos o sin stock</p>
          {attentionCount > 0 && (
            <p className="mt-2 text-xs font-semibold text-warning">Ver cuáles →</p>
          )}
        </button>
        <button
          onClick={() => { setStockFilter("out"); setPage(1); }}
          className={`rounded-2xl border bg-card p-4 text-left transition hover:shadow-md ${stockFilter === "out" ? "border-danger" : "border-border/60"}`}
        >
          <p className="text-sm text-muted-foreground">Se acabaron</p>
          <p className="mt-1 text-3xl font-extrabold text-danger">{outCount}</p>
          <p className="text-xs text-muted-foreground">hay que reponer</p>
        </button>
      </section>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o código… Ej: Café"
              aria-label="Buscar productos"
              className="h-14 pl-12 text-base"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar productos">
            {[
              { value: "all", label: "Todos" },
              { value: "attention", label: "Se me está acabando" },
              { value: "out", label: "Sin stock" },
              { value: "still", label: "Sin movimiento" },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => { setStockFilter(option.value as typeof stockFilter); setPage(1); }}
                aria-pressed={stockFilter === option.value}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold transition ${
                  stockFilter === option.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted/60 text-foreground hover:bg-muted"
                }`}
              >
                {option.label}
              </button>
            ))}
            <Select
              value={filterCategory}
              onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
              className="h-11 w-auto min-w-40"
              aria-label="Filtrar por categoría"
            >
              <option value="all">Todas las categorías</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </Select>
            {hasFilters && (
              <Button
                variant="ghost"
                className="h-11"
                onClick={() => { setStockFilter("all"); setFilterCategory("all"); setPage(1); }}
              >
                Limpiar filtros
              </Button>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              {loading ? "Cargando tu stock…" : `${filtered.length} producto${filtered.length === 1 ? "" : "s"}`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" className="h-10" onClick={() => setShowImportModal(true)}>
                <FileUp className="h-4 w-4" /> Traer mi lista
              </Button>
              <Button variant="ghost" className="h-10" onClick={() => exportProducts("csv")}>
                <Download className="h-4 w-4" /> Guardar copia
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 py-8 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-56 animate-pulse rounded-2xl bg-muted/60" />
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="flex flex-col items-center py-14 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-light/50 text-4xl" aria-hidden>📦</div>
              <h2 className="mt-4 text-xl font-bold">
                {search || hasFilters ? "No encontré productos con esos filtros." : "Tu stock está esperando."}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                {search || hasFilters
                  ? "Probá con otro nombre o tocá “Limpiar filtros”."
                  : "Cargá tu primer producto o traé tu lista desde un archivo. Es cuestión de minutos."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {!search && !hasFilters && (
                  <>
                    <Button className="h-12" onClick={() => setShowQuickModal(true)}>
                      <Plus className="h-5 w-5" /> Agregar mi primer producto
                    </Button>
                    <Button variant="secondary" className="h-12" onClick={() => setShowImportModal(true)}>
                      Traer mi lista
                    </Button>
                  </>
                )}
                {(search || hasFilters) && (
                  <Button variant="secondary" className="h-12" onClick={() => { setSearch(""); setStockFilter("all"); setFilterCategory("all"); }}>
                    Limpiar filtros
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    adjusting={Boolean(adjusting[product.id])}
                    onAdjustStock={(p, delta) => void adjustStock(p as Product, delta)}
                    onEdit={(p) => openEdit(p as Product)}
                    onDelete={(p) => setProductToDelete(p as Product)}
                  />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="mt-6 flex justify-center">
                  <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        ¿Querés ver ejemplos de cómo usar Ztocky?{" "}
        <Link href="/dashboard/help" className="font-semibold text-primary underline underline-offset-2">
          Mirá el centro de ayuda
        </Link>
      </p>

      <QuickProductModal
        open={showQuickModal}
        onClose={() => setShowQuickModal(false)}
        onSubmit={handleQuickSubmit}
        suppliers={suppliers}
      />

      <Modal
        open={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        title="Editar producto"
        description="Cambiá solo lo que quieras."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditingProduct(null)}>Cancelar</Button>
            <Button onClick={saveEdit} disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          {formErrors.general && <p role="alert" className="rounded-lg bg-danger-light p-3 text-sm text-danger">{formErrors.general}</p>}
          <Field label="Nombre del producto" required error={formErrors.name}>
            {(props) => <Input {...props} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quedan" error={formErrors.currentStock}>
              {(props) => <Input {...props} type="number" min="0" value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: e.target.value })} />}
            </Field>
            <Field label="Avisame cuando baje de">
              {(props) => <Input {...props} type="number" min="0" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} />}
            </Field>
            <Field label="Precio de venta" error={formErrors.sellingPrice}>
              {(props) => <Input {...props} type="number" min="0" step="0.01" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />}
            </Field>
            <Field label="Costo">
              {(props) => <Input {...props} type="number" min="0" step="0.01" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />}
            </Field>
          </div>
          <Field label="Categoría">
            {(props) => <Input {...props} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Ej: Almacén" />}
          </Field>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="h-4 w-4" />
            Producto activo
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title="¿Borrar este producto?"
        description={productToDelete ? `Vas a borrar “${productToDelete.name}”. Podés deshacerlo durante unos segundos desde el aviso.` : ""}
        confirmLabel="Borrar producto"
        onCancel={() => setProductToDelete(null)}
        onConfirm={() => {
          const product = productToDelete;
          setProductToDelete(null);
          if (product) void deleteProduct(product);
        }}
      />

      <Modal
        open={showImportModal}
        onClose={() => { setShowImportModal(false); setImportStep("idle"); setImportRecords([]); setImportResult(null); }}
        title="Traer mi lista de productos"
        description="Pegá tu lista o elegí un archivo. Nosotros la preparamos."
        size="lg"
        footer={
          importStep === "idle" ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={downloadTemplate}>Descargar plantilla</Button>
              <Button
                onClick={() => prepareImport(parseCsv(importText))}
                disabled={!importText.trim()}
              >
                Ver vista previa
              </Button>
            </div>
          ) : importStep === "preview" ? (
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setImportStep("idle")}>Volver</Button>
              <Button onClick={runImport}>Sí, agregarlos</Button>
            </div>
          ) : importStep === "done" ? (
            <div className="flex justify-end">
              <Button onClick={() => { setShowImportModal(false); setImportStep("idle"); setImportRecords([]); setImportText(""); }}>Listo</Button>
            </div>
          ) : null
        }
      >
        {importStep === "idle" && (
          <div className="space-y-4">
            <div className="rounded-xl bg-primary-light/40 p-4 text-sm leading-6">
              <p className="font-bold">La plantilla tiene tres columnas:</p>
              <p><strong>nombre</strong> (qué vendés), <strong>stock</strong> (cuántos tenés) y <strong>precio</strong> (cuánto cobrás).</p>
              <p className="mt-1">Ejemplo: <code className="rounded bg-card px-1">Café Brasil 1 kg,100,11800</code></p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="h-10" onClick={() => document.getElementById("import-csv-file")?.click()}>
                <FileText className="h-4 w-4" /> Elegir archivo CSV
              </Button>
              <Button variant="secondary" className="h-10" onClick={() => document.getElementById("import-excel-file")?.click()}>
                <FileSpreadsheet className="h-4 w-4" /> Elegir Excel
              </Button>
            </div>
            <input id="import-csv-file" type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void importFromFile(e, false)} />
            <input id="import-excel-file" type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => void importFromFile(e, true)} />
            <Field label="O pegá tu lista acá" hint="Una fila por producto, separada por comas.">
              {(props) => (
                <Textarea
                  {...props}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={TEMPLATE}
                  className="min-h-40 font-mono text-sm"
                />
              )}
            </Field>
          </div>
        )}

        {importStep === "preview" && (
          <div className="space-y-4">
            <h3 className="text-xl font-bold">Encontré {importRecords.length} productos. ¿Los agrego?</h3>
            <p className="text-sm text-muted-foreground">Revisá los primeros. El resto se va a agregar igual.</p>
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="table-modern">
                <thead><tr><th className="text-left">Nombre</th><th className="text-left">Stock</th><th className="text-left">Precio</th></tr></thead>
                <tbody>
                  {importRecords.slice(0, 6).map((record, index) => (
                    <tr key={index}>
                      <td className="font-semibold">{recordValue(record, "nombre", "name") || <span className="text-danger">Sin nombre</span>}</td>
                      <td>{recordValue(record, "stock", "stockactual", "currentstock") || "0"}</td>
                      <td>{moneyFormatter.format(Number(recordValue(record, "precio", "venta", "precioventa", "sellingprice")) || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              Los que no tengan código, Ztocky les pone uno automáticamente.
            </p>
          </div>
        )}

        {importStep === "importing" && (
          <div className="space-y-3 py-6 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <p className="font-semibold">Agregando tus productos…</p>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${importProgress}%` }} />
            </div>
          </div>
        )}

        {importStep === "done" && importResult && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-lg font-bold">
              {importResult.errors?.length ? <AlertTriangle className="h-5 w-5 text-warning" /> : <CheckCircle2 className="h-5 w-5 text-success" />}
              {importResult.created > 0
                ? `Se agregaron ${importResult.created} producto${importResult.created === 1 ? "" : "s"}.`
                : "No se pudo agregar ningún producto."}
            </p>
            {importResult.errors?.length ? (
              <div className="rounded-xl bg-danger-light/50 p-4 text-sm">
                <p className="font-bold">{importResult.errors.length} no se {importResult.errors.length === 1 ? "pudo" : "pudieron"}: revisalos acá.</p>
                <ul className="mt-2 space-y-1">
                  {importResult.errors.slice(0, 12).map((error, index) => <li key={index}>• {error}</li>)}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Ya están en tu stock, listos para vender.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
