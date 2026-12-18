"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination, ITEMS_PER_PAGE } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Download, Plus, Search, ClipboardList, Trash2, FileText, Package, Calendar, Send, Truck, CheckCircle, XCircle, ArrowRight, Pencil } from "lucide-react";
import { PurchaseSuggestionsCard } from "@/components/purchase-suggestions/purchase-suggestions-card";

type OrderItem = {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  quantity: number;
  receivedQty: number;
  unitPrice: number;
  totalPrice: number;
};

type Order = {
  id: string;
  supplierId: string;
  supplierName: string;
  status: string;
  totalAmount: number;
  notes: string | null;
  expectedAt: string | null;
  items: OrderItem[];
  createdAt: string;
};

type ProductOption = { id: string; name: string; sku: string; sellingPrice: number };
type SupplierOption = { id: string; name: string };
type OrderItemForm = { productId: string; quantity: string; unitPrice: string };

// ─── Status helpers ──────────────────────────────────────────────────────────

const LABELS: Record<string, string> = {
  DRAFT: "Borrador", SENT: "Enviada", CONFIRMED: "Confirmada",
  SHIPPED: "En camino", RECEIVED: "Recibida", CANCELLED: "Cancelada",
};

const TONES: Record<string, "muted" | "warning" | "success" | "danger" | "default"> = {
  DRAFT: "muted", SENT: "warning", CONFIRMED: "default",
  SHIPPED: "default", RECEIVED: "success", CANCELLED: "danger",
};

const NEXT_TRANSITIONS: Record<string, { status: string; label: string; icon: React.ElementType }[]> = {
  DRAFT: [
    { status: "SENT", label: "Enviar al proveedor", icon: Send },
    { status: "CANCELLED", label: "Cancelar orden", icon: XCircle },
  ],
  SENT: [
    { status: "CONFIRMED", label: "Confirmar recepción", icon: CheckCircle },
    { status: "CANCELLED", label: "Cancelar orden", icon: XCircle },
  ],
  CONFIRMED: [
    { status: "SHIPPED", label: "Marcar como enviado", icon: Truck },
    { status: "CANCELLED", label: "Cancelar orden", icon: XCircle },
  ],
  SHIPPED: [
    { status: "RECEIVED", label: "Recibir mercadería", icon: Package },
    { status: "CANCELLED", label: "Cancelar orden", icon: XCircle },
  ],
  RECEIVED: [],
  CANCELLED: [
    { status: "DRAFT", label: "Reabrir orden", icon: FileText },
  ],
};

const STEPS = ["DRAFT", "SENT", "CONFIRMED", "SHIPPED", "RECEIVED"];

function StatusTimeline({ status }: { status: string }) {
  if (status === "CANCELLED") {
    return (
      <div className="flex items-center gap-2 text-xs text-danger mb-3">
        <XCircle className="h-3.5 w-3.5" />
        Orden cancelada
      </div>
    );
  }
  const currentIdx = STEPS.indexOf(status);
  return (
    <div className="flex items-center gap-1 mb-3">
      {STEPS.map((step, i) => {
        const done = i <= currentIdx;
        return (
          <div key={step} className="flex items-center gap-1 flex-1">
            <div className={`flex items-center justify-center rounded-full text-[10px] font-bold h-5 w-5 shrink-0 transition-colors ${
              done ? "bg-primary text-white" : "bg-muted text-muted-foreground"
            }`}>
              {i + 1}
            </div>
            {i < STEPS.length - 1 && (
              <div className={`h-0.5 flex-1 transition-colors ${i < currentIdx ? "bg-primary" : "bg-muted"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Formatters ──────────────────────────────────────────────────────────────

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

// ─── Page ────────────────────────────────────────────────────────────────────

export default function PurchaseOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [orderItems, setOrderItems] = useState<OrderItemForm[]>([{ productId: "", quantity: "1", unitPrice: "0" }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderExpectedAt, setOrderExpectedAt] = useState("");
  const [receiveOrder, setReceiveOrder] = useState<Order | null>(null);
  const [receiveItems, setReceiveItems] = useState<{ productId: string; productName: string; purchasedQty: number; receivedQty: string; unitCost: string; pending: number }[]>([]);
  const [receiveNotes, setReceiveNotes] = useState("");
  const [receiveSaving, setReceiveSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [catalogMap, setCatalogMap] = useState<Map<string, { unitPrice: number; minOrderQty: number }>>(new Map());
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSupplier, setFilterSupplier] = useState("all");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, productsRes, suppliersRes] = await Promise.all([
        fetch("/api/dashboard/purchase-orders"),
        fetch("/api/dashboard/products?limit=500&offset=0"),
        fetch("/api/dashboard/suppliers"),
      ]);
      if (ordersRes.ok) setOrders((await ordersRes.json()).orders);
      if (productsRes.ok) setProducts((await productsRes.json()).products);
      if (suppliersRes.ok) setSuppliers((await suppliersRes.json()).suppliers);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openCreate = () => {
    setEditingOrder(null);
    setSelectedSupplier(""); setOrderNotes("");
    setOrderItems([{ productId: "", quantity: "1", unitPrice: "0" }]);
    setOrderExpectedAt("");
    setError(null); setShowModal(true);
  };

  const openEdit = (order: Order) => {
    setEditingOrder(order);
    setSelectedSupplier(order.supplierId);
    setOrderNotes(order.notes ?? "");
    setOrderExpectedAt(order.expectedAt ? order.expectedAt.slice(0, 10) : "");
    setOrderItems(order.items.map((i) => ({ productId: i.productId, quantity: String(i.quantity), unitPrice: String(i.unitPrice) })));
    setError(null); setShowModal(true);
  };

  const openReceive = (order: Order) => {
    setReceiveOrder(order);
    setReceiveItems(
      order.items
        .filter((i) => i.receivedQty < i.quantity)
        .map((i) => ({
          productId: i.productId,
          productName: i.productName,
          purchasedQty: i.quantity,
          pending: i.quantity - i.receivedQty,
          receivedQty: String(i.quantity - i.receivedQty),
          unitCost: String(i.unitPrice),
        })),
    );
    setReceiveNotes("");
    setError(null);
  };

  const updateReceiveItem = (index: number, field: "receivedQty" | "unitCost", value: string) => {
    const updated = [...receiveItems];
    updated[index] = { ...updated[index], [field]: value };
    setReceiveItems(updated);
  };

  const submitReceive = async () => {
    if (!receiveOrder) return;
    const payloadItems = receiveItems.map((r) => ({
      productId: r.productId,
      receivedQty: Number(r.receivedQty),
      unitCost: Number(r.unitCost),
    }));
    if (payloadItems.some((i) => i.receivedQty <= 0)) {
      setError("Cada producto debe tener una cantidad recibida mayor a 0");
      return;
    }
    setReceiveSaving(true); setError(null);
    try {
      const res = await fetch(`/api/dashboard/purchase-orders/${receiveOrder.id}/receive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payloadItems, notes: receiveNotes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error al recibir"); toast(data.error ?? "Error al recibir", "error");
        return;
      }
      setReceiveOrder(null);
      fetchData();
      toast(data.status === "RECEIVED" ? "Orden recibida por completo" : "Recepción parcial registrada", "success");
    } catch {
      setError("Error de conexión"); toast("Error de conexión", "error");
    } finally {
      setReceiveSaving(false);
    }
  };

  const handleSaveOrder = async () => {
    if (!selectedSupplier) { setError("Seleccionar un proveedor"); return; }
    const validItems = orderItems.filter((i) => i.productId && Number(i.quantity) > 0);
    if (validItems.length === 0) { setError("Agregar al menos un item"); return; }
    setSaving(true); setError(null);
    const isEdit = !!editingOrder;
    try {
      const res = await fetch(isEdit ? `/api/dashboard/purchase-orders/${editingOrder!.id}` : "/api/dashboard/purchase-orders", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? {} : { supplierId: selectedSupplier }),
          notes: orderNotes,
          expectedAt: orderExpectedAt || null,
          items: validItems.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), unitPrice: Number(i.unitPrice) })),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Error"); toast(data.error ?? "Error al guardar", "error"); return; }
      setShowModal(false); fetchData();
      toast(isEdit ? "Orden actualizada" : "Orden creada", "success");
    } catch { setError("Error de conexión"); toast("Error de conexión", "error"); } finally { setSaving(false); }
  };

  const changeStatus = async (orderId: string, newStatus: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/dashboard/purchase-orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        fetchData();
        toast(`Estado actualizado a "${newStatus}"`, "success");
      } else {
        toast("No se pudo cambiar el estado", "error");
      }
    } catch { toast("Error de conexión", "error"); } finally { setSaving(false); }
  };

  const deleteOrder = async (id: string) => {
    try {
      const res = await fetch(`/api/dashboard/purchase-orders/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
        toast("Orden eliminada", "success");
      } else {
        toast("No se pudo eliminar la orden", "error");
      }
    } catch { toast("Error de conexión", "error"); }
  };

  const handleDelete = (id: string) => {
    const order = orders.find((o) => o.id === id);
    if (order) setOrderToDelete(order);
  };

  const loadCatalog = async (supplierId: string) => {
    if (!supplierId) { setCatalogMap(new Map()); return; }
    try {
      const res = await fetch(`/api/dashboard/catalog?supplierId=${supplierId}`);
      if (res.ok) {
        const data = await res.json();
        const map = new Map<string, { unitPrice: number; minOrderQty: number }>();
        data.items.forEach((item: { productId: string; unitPrice: number; minOrderQty: number }) => {
          map.set(item.productId, { unitPrice: item.unitPrice, minOrderQty: item.minOrderQty });
        });
        setCatalogMap(map);
      }
    } catch { /* fail silently */ }
  };

  const handleSupplierChange = (supplierId: string) => {
    setSelectedSupplier(supplierId);
    setOrderItems([{ productId: "", quantity: "1", unitPrice: "0" }]);
    loadCatalog(supplierId);
  };

  const handleItemProductChange = (index: number, productId: string) => {
    const updated = [...orderItems];
    const catalog = catalogMap.get(productId);
    updated[index] = {
      productId,
      quantity: updated[index].quantity,
      unitPrice: catalog ? String(catalog.unitPrice) : "0",
    };
    setOrderItems(updated);
  };

  const addItem = () => setOrderItems([...orderItems, { productId: "", quantity: "1", unitPrice: "0" }]);
  const removeItem = (index: number) => { if (orderItems.length > 1) setOrderItems(orderItems.filter((_, i) => i !== index)); };
  const updateItem = (index: number, field: keyof OrderItemForm, value: string) => {
    const updated = [...orderItems];
    updated[index] = { ...updated[index], [field]: value };
    setOrderItems(updated);
  };

  const handleExport = () => {
    const headers = ["ID", "Proveedor", "Estado", "Total", "Notas", "Fecha", "Items"];
    const rows = orders.map((o) => [
      o.id.slice(0, 8).toUpperCase(), o.supplierName,
      LABELS[o.status] ?? o.status, o.totalAmount,
      o.notes ?? "", o.createdAt.slice(0, 10),
      o.items.map((i) => `${i.productName} x${i.quantity}`).join(" | "),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((v) => `"${v}"`).join(","))].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `ordenes_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  const filtered = orders.filter((o) => {
    const matchesSearch = o.supplierName.toLowerCase().includes(search.toLowerCase()) ||
          o.status.toLowerCase().includes(search.toLowerCase()) ||
          o.id.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === "all" || o.status === filterStatus;
    const matchesSupplier = filterSupplier === "all" || o.supplierId === filterSupplier;
    return matchesSearch && matchesStatus && matchesSupplier;
  });
  const uniqueSuppliers = [...new Map(orders.map((o) => [o.supplierId, o.supplierName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const statusOptions = ["DRAFT", "SENT", "CONFIRMED", "SHIPPED", "RECEIVED", "CANCELLED"];
  const statusLabels: Record<string, string> = { DRAFT: "Borrador", SENT: "Enviada", CONFIRMED: "Confirmada", SHIPPED: "En camino", RECEIVED: "Recibida", CANCELLED: "Cancelada" };

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginatedOrders = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="page-title text-3xl font-bold tracking-tight">Órdenes de compra</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ciclo completo: seguimiento desde el borrador hasta la recepción.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="h-4 w-4" /> Exportar
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Nueva orden
          </Button>
        </div>
      </div>

      <PurchaseSuggestionsCard onOrdersCreated={fetchData} />

      <Card className="card-hover">
        <CardHeader className="pb-4">
          <CardTitle>Órdenes</CardTitle>
          <div className="relative max-w-sm mt-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar por proveedor, estado o ID..." value={search} onChange={(e) => handleSearchChange(e.target.value)} className="pl-9" />
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <div className="flex rounded-lg border border-border overflow-hidden flex-wrap">
              <button
                onClick={() => { setFilterStatus("all"); setPage(1); }}
                className={`px-3 py-1 text-xs font-medium transition ${
                  filterStatus === "all"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-muted/60"
                }`}
              >
                Todas
              </button>
              {statusOptions.map((s) => (
                <button
                  key={s}
                  onClick={() => { setFilterStatus(s); setPage(1); }}
                  className={`px-3 py-1 text-xs font-medium transition ${
                    filterStatus === s
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted/60"
                  }`}
                >
                  {statusLabels[s]}
                </button>
              ))}
            </div>
            {uniqueSuppliers.length > 0 && (
              <select
                value={filterSupplier}
                onChange={(e) => { setFilterSupplier(e.target.value); setPage(1); }}
                className="h-8 rounded-lg border border-border bg-card px-2 text-xs font-medium text-foreground outline-none transition hover:border-primary/40 focus:border-primary/40 focus:ring-2 focus:ring-primary/10"
              >
                <option value="all">Todos los proveedores</option>
                {uniqueSuppliers.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            )}
            {(filterStatus !== "all" || filterSupplier !== "all") && (
              <button
                onClick={() => { setFilterStatus("all"); setFilterSupplier("all"); setPage(1); }}
                className="px-3 py-1 text-xs font-medium text-danger hover:bg-danger/10 rounded-lg transition"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="p-6">
              <TableSkeleton rows={6} cols={5} />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={search ? "Sin resultados." : "No hay órdenes de compra"}
              description={search ? "Intentá con otros términos de búsqueda." : "Las órdenes de compra se generan desde las alertas de stock o manualmente desde acá."}
            />
          ) : (
            <div className="space-y-3">
              {paginatedOrders.map((order) => {
                const transitions = NEXT_TRANSITIONS[order.status] ?? [];
                return (
                  <div key={order.id} className="rounded-xl border border-border bg-card overflow-hidden">
                    <div className="p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft">
                            <FileText className="h-5 w-5 text-accent" />
                          </div>
                          <div>
                            <p className="font-semibold text-sm">
                              <span className="font-mono">{order.id.slice(0, 8).toUpperCase()}</span>
                              <span className="text-muted-foreground font-normal mx-1.5">·</span>
                              {order.supplierName}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <Badge tone={TONES[order.status] ?? "muted"}>{LABELS[order.status] ?? order.status}</Badge>
                              <span className="text-xs text-muted-foreground">
                                <Calendar className="h-3 w-3 inline mr-0.5" />
                                {order.createdAt.slice(0, 10)}
                              </span>
                              {order.expectedAt && ["DRAFT", "SENT", "CONFIRMED", "SHIPPED"].includes(order.status) && (
                                <span className="text-xs text-muted-foreground">
                                  <Truck className="h-3 w-3 inline mr-0.5" />
                                  entrega: {order.expectedAt.slice(0, 10)}
                                </span>
                              )}
                              {order.expectedAt && ["SENT", "CONFIRMED", "SHIPPED"].includes(order.status) && new Date(order.expectedAt) < new Date() && (
                                <Badge tone="danger">Atrasada</Badge>
                              )}
                              <span className="text-xs font-bold">{money.format(order.totalAmount)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {order.status === "DRAFT" && (
                            <Button variant="ghost" className="h-8 px-2 text-xs" onClick={() => openEdit(order)}>
                              <Pencil className="h-3.5 w-3.5" /> Editar
                            </Button>
                          )}
                          {transitions.map((t) => (
                            <Button
                              key={t.status}
                              variant={t.status === "CANCELLED" ? "ghost" : "primary"}
                              className="h-8 px-3 text-xs"
                              onClick={() => changeStatus(order.id, t.status)}
                              disabled={saving}
                            >
                              <t.icon className="h-3.5 w-3.5" />
                              {t.label}
                            </Button>
                          ))}
                          {["SENT", "CONFIRMED", "SHIPPED"].includes(order.status) && order.items.some((i) => i.receivedQty < i.quantity) && (
                            <Button
                              variant="secondary"
                              className="h-8 px-3 text-xs"
                              onClick={() => openReceive(order)}
                              disabled={saving}
                            >
                              <Package className="h-3.5 w-3.5" />
                              Recibir
                            </Button>
                          )}
                          <button
                            onClick={() => {
                              const w = window.open("", "_blank");
                              if (!w) return;
                              w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Orden #${order.id.slice(0, 8).toUpperCase()}</title><style>body{font-family:sans-serif;padding:40px;color:#1a1a1a}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:8px 12px;text-align:left;border-bottom:1px solid #ddd}th{background:#f5f5f5}td:last-child,th:last-child{text-align:right}h1{font-size:20px;color:#038786}.total{font-size:18px;font-weight:bold;color:#038786;text-align:right;margin-top:16px}.notes{margin-top:16px;color:#666;font-size:13px}</style></head><body>
<h1>Ztocky — Orden de compra</h1>
<p style="color:#666">#${order.id.slice(0, 8).toUpperCase()} · ${order.supplierName} · ${new Date(order.createdAt).toLocaleDateString("es-AR")}</p>
<table><thead><tr><th>Producto</th><th>Cant.</th><th>P. Unit.</th><th>Subtotal</th></tr></thead><tbody>
${order.items.map((i) => `<tr><td>${i.productName}</td><td>${i.quantity}</td><td>${money.format(i.unitPrice)}</td><td>${money.format(i.totalPrice)}</td></tr>`).join("")}
</tbody></table>
<p class="total">Total: ${money.format(order.totalAmount)}</p>
${order.notes ? `<p class="notes"><strong>Notas:</strong> ${order.notes}</p>` : ""}
<p style="margin-top:32px;font-size:12px;color:#999;text-align:center">Generado por Ztocky</p>
<script>window.print()</script></body></html>`);
                              w.document.close();
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted"
                            title="Descargar PDF"
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v4a1 1 0 001 1h4" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 12v6m-3-3l3 3 3-3" /></svg>
                          </button>
                          <button
                            onClick={() => setExpandedId(expandedId === order.id ? null : order.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted"
                          >
                            <ArrowRight className={`h-4 w-4 transition-transform ${expandedId === order.id ? "rotate-90" : ""}`} />
                          </button>
                          {order.status !== "RECEIVED" && (
                            <button
                              onClick={() => handleDelete(order.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-danger-light hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {expandedId === order.id && (
                      <div className="border-t border-border px-4 py-4 space-y-4 bg-muted/30">
                        <StatusTimeline status={order.status} />
                        {order.notes && (
                          <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">Notas:</span> {order.notes}
                          </p>
                        )}
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-muted-foreground border-b border-border">
                              <th className="text-left pb-2 font-medium">Producto</th>
                              <th className="text-right pb-2 font-medium">Cant.</th>
                              <th className="text-right pb-2 font-medium">Recibido</th>
                              <th className="text-right pb-2 font-medium">Precio</th>
                              <th className="text-right pb-2 font-medium">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {order.items.map((item) => (
                              <tr key={item.id} className="border-b border-border/50">
                                <td className="py-1.5">
                                  <p className="font-medium">{item.productName}</p>
                                  <p className="text-muted-foreground">{item.productSku}</p>
                                </td>
                                <td className="text-right py-1.5">{item.quantity}</td>
                                <td className="text-right py-1.5">
                                  {item.receivedQty > 0 ? (
                                    <span className={item.receivedQty >= item.quantity ? "text-success" : "text-warning"}>
                                      {item.receivedQty}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="text-right py-1.5">{money.format(item.unitPrice)}</td>
                                <td className="text-right py-1.5 font-medium">{money.format(item.totalPrice)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="font-bold text-sm">
                              <td colSpan={3} className="text-right pt-2">Total</td>
                              <td className="text-right pt-2 text-primary">{money.format(order.totalAmount)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {filtered.length > 0 && (
            <div className="mt-4 flex justify-center">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          )}
        </CardContent>
      </Card>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl bg-card p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-4">{editingOrder ? "Editar orden" : "Nueva orden de compra"}</h2>
            {error && <div className="mb-4 rounded-lg bg-danger-light p-3 text-sm text-danger">{error}</div>}
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Proveedor *</label>
                <select className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  value={selectedSupplier} onChange={(e) => handleSupplierChange(e.target.value)}>
                  <option value="">Seleccionar proveedor...</option>
                  {suppliers.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Notas</label>
                <Input value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} placeholder="Notas opcionales..." />
              </div>
              <div>
                <label className="text-sm font-medium">Fecha estimada de entrega</label>
                <Input type="date" value={orderExpectedAt} onChange={(e) => setOrderExpectedAt(e.target.value)} className="w-full sm:max-w-xs" />
              </div>
              <div>
                <label className="text-sm font-medium">Productos</label>
                {/* Desktop header */}
                <div className="hidden sm:grid grid-cols-[1fr_5rem_7rem_6rem_2rem] gap-2 mt-2 text-xs font-medium text-muted-foreground px-1">
                  <span>Producto</span>
                  <span className="text-center">Cantidad</span>
                  <span className="text-center">Precio unit.</span>
                  <span className="text-center">Subtotal</span>
                  <span />
                </div>
                {orderItems.map((item, index) => {
                  const subtotal = Number(item.quantity) * Number(item.unitPrice);
                  const catalogEntry = item.productId ? catalogMap.get(item.productId) : undefined;
                  const fromCatalog = catalogEntry && catalogEntry.unitPrice === Number(item.unitPrice);
                  return (
                  <div key={index}>
                    {/* Desktop row */}
                    <div className="hidden sm:grid grid-cols-[1fr_5rem_7rem_6rem_2rem] gap-2 mt-2 items-center rounded-lg border border-border p-2 bg-card">
                      <select className="h-10 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        value={item.productId} onChange={(e) => handleItemProductChange(index, e.target.value)}>
                        <option value="">Seleccionar...</option>
                        {products
                          .filter((p) => !selectedSupplier || catalogMap.size === 0 || catalogMap.has(p.id))
                          .sort((a, b) => {
                            const aCat = catalogMap.get(a.id);
                            const bCat = catalogMap.get(b.id);
                            return (bCat ? 1 : 0) - (aCat ? 1 : 0);
                          })
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                      </select>
                      <Input type="number" className="h-10 text-center" value={item.quantity} onChange={(e) => updateItem(index, "quantity", e.target.value)} placeholder="0" min="1" />
                      <div>
                        <Input type="number" className="h-10 text-center" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(index, "unitPrice", e.target.value)} placeholder="$0" min="0" />
                        {catalogEntry && (
                          <p className={`text-[10px] text-center mt-0.5 ${fromCatalog ? "text-primary font-medium" : "text-muted-foreground"}`}>
                            {fromCatalog ? "Precio de catálogo" : `Catálogo: $${catalogEntry.unitPrice}`}
                          </p>
                        )}
                      </div>
                      <div className="flex h-10 items-center justify-end rounded-lg bg-muted/50 px-3 text-sm font-semibold">
                        {money.format(subtotal)}
                      </div>
                      <button onClick={() => removeItem(index)} className="inline-flex h-10 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-danger-light hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    {/* Mobile card */}
                    <div className="sm:hidden rounded-lg border border-border p-3 mt-2 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <select className="flex-1 h-9 rounded-lg border border-border bg-card px-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                          value={item.productId} onChange={(e) => handleItemProductChange(index, e.target.value)}>
                          <option value="">Seleccionar...</option>
                          {products
                            .filter((p) => !selectedSupplier || catalogMap.size === 0 || catalogMap.has(p.id))
                            .sort((a, b) => {
                              const aCat = catalogMap.get(a.id);
                              const bCat = catalogMap.get(b.id);
                              return (bCat ? 1 : 0) - (aCat ? 1 : 0);
                            })
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.sku})
                              </option>
                            ))}
                        </select>
                        <button onClick={() => removeItem(index)} className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-danger-light hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-muted-foreground mb-0.5 block">Cantidad</label>
                          <Input type="number" className="h-9 text-center" value={item.quantity} onChange={(e) => updateItem(index, "quantity", e.target.value)} placeholder="0" min="1" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground mb-0.5 block">Precio unit.</label>
                          <Input type="number" className="h-9 text-center" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(index, "unitPrice", e.target.value)} placeholder="$0" min="0" />
                          {catalogEntry && (
                            <p className={`text-[10px] text-center mt-0.5 ${fromCatalog ? "text-primary font-medium" : "text-muted-foreground"}`}>
                              {fromCatalog ? "Precio de catálogo" : `Catálogo: $${catalogEntry.unitPrice}`}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground mb-0.5 block">Subtotal</label>
                          <div className="flex h-9 items-center justify-end rounded-lg bg-muted/50 px-2 text-sm font-semibold">{money.format(subtotal)}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );})}
                {orderItems.length > 0 && (
                  <div className="flex items-center justify-between mt-3 rounded-lg bg-muted/50 p-3 text-sm">
                    <span className="text-muted-foreground">{orderItems.length} producto{orderItems.length > 1 ? "s" : ""}</span>
                    <span className="font-bold text-primary text-base">
                      Total: {money.format(orderItems.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0))}
                    </span>
                  </div>
                )}
                <Button variant="ghost" className="mt-2 text-sm" onClick={addItem}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Agregar item
                </Button>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="ghost" onClick={() => setShowModal(false)}>Cancelar</Button>
              <Button onClick={handleSaveOrder} disabled={saving}>{saving ? "Creando..." : "Crear orden"}</Button>
            </div>
          </div>
        </div>
      )}

      {receiveOrder && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl bg-card p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-1">Recibir mercadería</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Orden <span className="font-mono">{receiveOrder.id.slice(0, 8).toUpperCase()}</span> · {receiveOrder.supplierName}
            </p>
            {error && <div className="mb-4 rounded-lg bg-danger-light p-3 text-sm text-danger">{error}</div>}

            <div className="mb-4">
              <label className="text-sm font-medium block mb-1">Notas de recepción</label>
              <Input value={receiveNotes} onChange={(e) => setReceiveNotes(e.target.value)} placeholder="Pendientes, faltantes, observaciones..." />
            </div>

            <div className="space-y-3">
              {receiveItems.map((item, index) => {
                const diff = Number(item.receivedQty) - item.purchasedQty;
                return (
                  <div key={item.productId} className="rounded-lg border border-border p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{item.productName}</p>
                      <Badge tone="muted">{item.pending} pendiente</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] text-muted-foreground mb-0.5 block">Recibido</label>
                        <Input
                          type="number"
                          className="h-9 text-center"
                          min={0}
                          max={item.pending}
                          value={item.receivedQty}
                          onChange={(e) => updateReceiveItem(index, "receivedQty", e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-muted-foreground mb-0.5 block">Costo unitario</label>
                        <Input
                          type="number"
                          className="h-9 text-center"
                          step="0.01"
                          min={0}
                          value={item.unitCost}
                          onChange={(e) => updateReceiveItem(index, "unitCost", e.target.value)}
                        />
                      </div>
                    </div>
                    {diff !== 0 && (
                      <p className={`text-[11px] ${diff < 0 ? "text-danger" : "text-warning"}`}>
                        {diff < 0 ? `Faltan ${Math.abs(diff)} respecto a lo pedido` : `Llegan ${diff} más de lo pedido`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm flex items-center justify-between">
              <span className="text-muted-foreground">Costo total de esta recepción</span>
              <span className="font-bold text-primary">
                {money.format(receiveItems.reduce((sum, r) => sum + Number(r.receivedQty || 0) * Number(r.unitCost || 0), 0))}
              </span>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <Button variant="ghost" onClick={() => setReceiveOrder(null)}>Cancelar</Button>
              <Button onClick={submitReceive} disabled={receiveSaving}>
                <Package className="h-4 w-4" />
                {receiveSaving ? "Registrando..." : "Confirmar recepción"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(orderToDelete)}
        title="¿Borrar esta orden de compra?"
        description={
          orderToDelete
            ? `Se va a borrar la orden de ${orderToDelete.supplierName} por ${new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(orderToDelete.totalAmount)}. Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Borrar orden"
        onCancel={() => setOrderToDelete(null)}
        onConfirm={() => {
          const id = orderToDelete?.id;
          setOrderToDelete(null);
          if (id) deleteOrder(id);
        }}
      />
    </div>
  );
}
