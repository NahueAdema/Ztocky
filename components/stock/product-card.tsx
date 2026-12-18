"use client";

import { Minus, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { moneyFormatter } from "@/lib/format";
import { cn } from "@/lib/utils";

export type StockProduct = {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  imageUrl?: string | null;
  currentStock: number;
  minStock: number;
  costPrice: number;
  sellingPrice: number;
  category: string | null;
  isActive: boolean;
  burnRate?: number;
  daysRemaining?: number;
  suppliers?: { supplierId: string; supplierName: string }[];
};

export type StockStatus = "out" | "critical" | "low" | "ok";

export function getStockStatus(product: StockProduct): StockStatus {
  if (product.currentStock <= 0) return "out";
  const days = product.daysRemaining ?? 999;
  if (product.currentStock <= product.minStock / 2 || days <= 3) return "critical";
  if (product.currentStock <= product.minStock || days <= 7) return "low";
  return "ok";
}

const statusConfig: Record<StockStatus, { label: string; emoji: string; className: string; dot: string }> = {
  out: { label: "Se acabó", emoji: "🔴", className: "bg-danger-light text-danger", dot: "bg-danger" },
  critical: { label: "Se acaba", emoji: "🔴", className: "bg-danger-light text-danger", dot: "bg-danger" },
  low: { label: "Pocos", emoji: "🟡", className: "bg-warning-light text-warning", dot: "bg-warning" },
  ok: { label: "Está bien", emoji: "🟢", className: "bg-success-light text-success", dot: "bg-success" },
};

export function ProductCard({
  product,
  onAdjustStock,
  onEdit,
  onDelete,
  adjusting = false,
}: {
  product: StockProduct;
  onAdjustStock: (product: StockProduct, delta: number) => void;
  onEdit: (product: StockProduct) => void;
  onDelete: (product: StockProduct) => void;
  adjusting?: boolean;
}) {
  const status = getStockStatus(product);
  const config = statusConfig[status];
  const noMovement = (product.burnRate ?? 0) === 0;

  return (
    <article
      id={`producto-${product.id}`}
      className={cn(
        "flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm transition hover:shadow-md",
        status === "out" || status === "critical" ? "border-danger/30" : status === "low" ? "border-warning/30" : "border-border/60",
      )}
    >
      <div className="flex items-start gap-3">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-light/50 text-xl font-bold text-primary-dark" aria-hidden>
            {product.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-6 text-foreground">{product.name}</h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {product.category || "Sin categoría"}
            {product.suppliers?.length ? ` · ${product.suppliers.length} proveedor${product.suppliers.length > 1 ? "es" : ""}` : ""}
          </p>
          <div className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${config.className}`}>
            <span className={cn("h-2 w-2 rounded-full", config.dot)} aria-hidden />
            <span aria-hidden>{config.emoji}</span>
            {config.label}
          </div>
        </div>
        <DropdownMenu
          trigger={
            <button
              type="button"
              aria-label={`Más opciones para ${product.name}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          }
        >
          <DropdownMenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(product)}>
            Editar producto
          </DropdownMenuItem>
          <DropdownMenuItem icon={<Trash2 className="h-4 w-4" />} onClick={() => onDelete(product)}>
            Eliminar
          </DropdownMenuItem>
        </DropdownMenu>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl bg-muted/40 p-4">
        <div>
          <p className="text-sm text-muted-foreground">Quedan</p>
          <p className="text-3xl font-extrabold leading-tight text-foreground">
            {product.currentStock} <span className="text-base font-semibold text-muted-foreground">unidades</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {noMovement ? "Sin movimiento último" : `Aviso al llegar a ${product.minStock}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            className="h-12 w-12 text-xl"
            disabled={adjusting || product.currentStock <= 0}
            onClick={() => onAdjustStock(product, -1)}
            aria-label={`Quitar una unidad de ${product.name}`}
          >
            <Minus className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            className="h-12 w-12 text-xl"
            disabled={adjusting}
            onClick={() => onAdjustStock(product, 1)}
            aria-label={`Sumar una unidad a ${product.name}`}
          >
            <Plus className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">Precio de venta</span>
        <span className="font-bold text-foreground">{moneyFormatter.format(product.sellingPrice)}</span>
      </div>
    </article>
  );
}
