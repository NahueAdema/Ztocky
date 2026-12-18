"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, ScanLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { moneyFormatter } from "@/lib/format";
import { friendlyError } from "@/lib/friendly-error";
import { ExampleHint } from "@/components/ui/example-hint";
import { useCameraScanner } from "@/components/pos/useCameraScanner";

export type QuickProductInput = {
  name: string;
  imageUrl: string | null;
  barcode: string;
  currentStock: number;
  minStock: number;
  sellingPrice: number;
  costPrice: number;
  category: string;
  supplierId: string;
  catalogUnitPrice: string;
  catalogMinQty: string;
};

interface QuickProductModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: QuickProductInput) => Promise<void>;
  suppliers: { id: string; name: string }[];
}

/** Reduce la foto para guardarla sin ocupar espacio de más. */
async function resizeImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer la foto"));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo abrir la foto"));
    img.src = dataUrl;
  });
  const max = 480;
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

const initialForm = {
  name: "",
  barcode: "",
  currentStock: "1",
  minStock: "10",
  sellingPrice: "",
  costPrice: "",
  category: "",
  supplierId: "",
  catalogUnitPrice: "",
  catalogMinQty: "1",
};

export function QuickProductModal({ open, onClose, onSubmit, suppliers }: QuickProductModalProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showBarcode, setShowBarcode] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const { cameraActive, cameraError, startCamera, stopCamera, videoRef } = useCameraScanner({
    onScan: (code) => setForm((prev) => ({ ...prev, barcode: code })),
  });

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setForm(initialForm);
    setErrors({});
    setShowMore(false);
    setShowBarcode(false);
    setImageUrl(null);
  }, [open]);

  useEffect(() => {
    if (!open && cameraActive) stopCamera();
  }, [open, cameraActive, stopCamera]);

  const set = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 0 && !form.name.trim()) next.name = "Escribí el nombre del producto.";
    if (step === 1) {
      if (!Number.isFinite(Number(form.currentStock)) || Number(form.currentStock) < 0) {
        next.currentStock = "Poné cuántas unidades tenés (0 o más).";
      }
      if (!Number.isFinite(Number(form.minStock)) || Number(form.minStock) < 0) {
        next.minStock = "Poné un número de aviso (0 o más).";
      }
    }
    if (step === 2) {
      if (!Number.isFinite(Number(form.sellingPrice)) || Number(form.sellingPrice) < 0) {
        next.sellingPrice = "Poné el precio de venta (0 o más).";
      }
      if (form.supplierId && Number(form.catalogUnitPrice) <= 0) {
        next.catalogUnitPrice = "Poné cuánto te cobra el proveedor.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const nextStep = () => {
    if (validateStep()) setStep((s) => s + 1);
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        imageUrl,
        barcode: form.barcode.trim(),
        currentStock: Number(form.currentStock),
        minStock: Number(form.minStock),
        sellingPrice: Number(form.sellingPrice),
        costPrice: Number(form.costPrice) || 0,
        category: form.category.trim(),
        supplierId: form.supplierId,
        catalogUnitPrice: form.catalogUnitPrice,
        catalogMinQty: form.catalogMinQty,
      });
    } catch (error) {
      setErrors({ general: friendlyError(error, "No se pudo agregar el producto. Intentá de nuevo.") });
    } finally {
      setSubmitting(false);
    }
  };

  const profit = Number(form.sellingPrice) - Number(form.costPrice);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === 0 ? "¿Qué producto querés cargar?" : step === 1 ? "¿Cuánto stock tenés?" : "¿A cuánto lo vendés?"}
      description={`Paso ${step + 1} de 3 · Podés completar el resto después.`}
      size="md"
      footer={
        <div className="flex items-center justify-between gap-2">
          <div>
            {step > 0 && (
              <Button variant="ghost" onClick={() => { setErrors({}); setStep((s) => s - 1); }}>
                <ChevronLeft className="h-4 w-4" /> Atrás
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            {step < 2 ? (
              <Button onClick={nextStep}>
                Siguiente <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={submitting}>
                {submitting ? "Agregando..." : "Agregar producto"}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="mb-4 flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-primary" : "bg-muted"}`}
          />
        ))}
      </div>

      {errors.general && (
        <p role="alert" className="mb-4 rounded-lg bg-danger-light px-3 py-2 text-sm font-medium text-danger">
          {errors.general}
        </p>
      )}

      {step === 0 && (
        <div className="space-y-5">
          <Field label="Nombre del producto" required error={errors.name} hint="Escribilo como lo llamás en tu negocio.">
            {(props) => (
              <Input
                {...props}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Ej: Café Brasil 1 kg"
                autoFocus
              />
            )}
          </Field>
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-3">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="Foto del producto" className="h-16 w-16 rounded-lg object-cover" />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-muted text-2xl" aria-hidden>📷</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">¿Querés ponerle una foto?</p>
              <p className="text-xs text-muted-foreground">Opcional. Sirve para reconocerlo más rápido.</p>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-primary">
                {imageUrl ? "Cambiar foto" : "Elegir foto"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try { setImageUrl(await resizeImage(file)); }
                      catch { setErrors((prev) => ({ ...prev, general: "No se pudo leer la foto. Probá con otra." })); }
                    }
                    e.target.value = "";
                  }}
                />
              </label>
              {imageUrl && (
                <button type="button" onClick={() => setImageUrl(null)} className="ml-3 text-xs font-medium text-danger">
                  Quitar
                </button>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <button
              type="button"
              onClick={() => setShowBarcode((value) => !value)}
              aria-expanded={showBarcode}
              className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-primary"
            >
              ¿Tiene código de barras?
              <span className="text-xs font-medium">{showBarcode ? "Ocultar" : "Agregarlo (opcional)"}</span>
            </button>
            {showBarcode && (
              <>
                <p className="mt-1 text-xs text-muted-foreground">Podés escribirlo o escanearlo con la cámara. Si no lo ponés, nosotros generamos uno.</p>
                <ExampleHint>Ej: 7791234567890. Es el número que aparece debajo del código de barras del paquete.</ExampleHint>
                <div className="mt-3 flex gap-2">
                  <Input
                    value={form.barcode}
                    onChange={(e) => set("barcode", e.target.value)}
                    placeholder="Ej: 7791234567890"
                    aria-label="Código de barras"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => (cameraActive ? stopCamera() : startCamera())}
                    aria-label={cameraActive ? "Apagar cámara" : "Escanear código de barras"}
                  >
                    <ScanLine className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
            <video ref={videoRef} className={`mt-3 w-full rounded-lg ${cameraActive ? "block" : "hidden"}`} playsInline muted />
            {cameraError && (
              <p role="alert" className="mt-2 text-xs text-danger">
                {friendlyError(cameraError, cameraError)}
              </p>
            )}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <Field label="¿Cuántas unidades tenés?" error={errors.currentStock} hint="Contá lo que hay en tu depósito o estantería.">
            {(props) => (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-12 w-12 shrink-0 text-xl"
                  onClick={() => set("currentStock", String(Math.max(0, Number(form.currentStock || 0) - 1)))}
                  aria-label="Quitar una unidad"
                >
                  <Minus className="h-5 w-5" />
                </Button>
                <Input
                  {...props}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={form.currentStock}
                  onChange={(e) => set("currentStock", e.target.value)}
                  className="h-12 text-center text-lg font-bold"
                  autoFocus
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="h-12 w-12 shrink-0 text-xl"
                  onClick={() => set("currentStock", String(Number(form.currentStock || 0) + 1))}
                  aria-label="Sumar una unidad"
                >
                  <Plus className="h-5 w-5" />
                </Button>
              </div>
            )}
          </Field>
          <Field
            label="Avisame cuando baje de"
            error={errors.minStock}
            hint="Te avisamos cuando queden menos unidades de este número."
          >
            {(props) => (
              <Input
                {...props}
                type="number"
                min="0"
                inputMode="numeric"
                value={form.minStock}
                onChange={(e) => set("minStock", e.target.value)}
                className="h-12 text-lg font-semibold"
              />
            )}
          </Field>
          <p className="rounded-xl bg-primary-light/40 px-3 py-2 text-sm text-primary">
            Con {form.currentStock || 0} unidades y aviso en {form.minStock || 0}, vas a ver una alerta antes de quedarte sin stock.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <Field label="Precio de venta" required error={errors.sellingPrice} hint="Cuánto le cobrás al cliente por unidad.">
            {(props) => (
              <Input
                {...props}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.sellingPrice}
                onChange={(e) => set("sellingPrice", e.target.value)}
                placeholder="Ej: 11800"
                className="h-12 text-lg font-semibold"
                autoFocus
              />
            )}
          </Field>
          <Field label="¿Cuánto te costó?" hint="Opcional. Con esto calculamos tu ganancia.">
            {(props) => (
              <Input
                {...props}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.costPrice}
                onChange={(e) => set("costPrice", e.target.value)}
                placeholder="Ej: 7400"
              />
            )}
          </Field>
          {Number(form.sellingPrice) > 0 && Number(form.costPrice) > 0 && (
            <p className="rounded-xl bg-success-light px-3 py-2 text-sm font-semibold text-success">
              Ganás {moneyFormatter.format(profit)} por unidad.
            </p>
          )}
          <Field label="Categoría" hint="Opcional. Sirve para ordenar tu lista.">
            {(props) => (
              <Input
                {...props}
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
                placeholder="Ej: Almacén, Bebidas, Limpieza..."
              />
            )}
          </Field>
          <button
            type="button"
            onClick={() => setShowMore((value) => !value)}
            className="text-sm font-semibold text-primary"
          >
            {showMore ? "Ocultar opciones" : "Más opciones (proveedor)"}
          </button>
          {showMore && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              {suppliers.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no cargaste proveedores. Podés hacerlo después.</p>
              ) : (
                <>
                  <Field label="Proveedor">
                    {(props) => (
                      <Select
                        {...props}
                        value={form.supplierId}
                        onChange={(e) => set("supplierId", e.target.value)}
                      >
                        <option value="">Sin proveedor</option>
                        {suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label="Precio de compra" error={errors.catalogUnitPrice}>
                    {(props) => (
                      <Input {...props} type="number" min="0" step="0.01" value={form.catalogUnitPrice} onChange={(e) => set("catalogUnitPrice", e.target.value)} placeholder="Ej: 7000" />
                    )}
                  </Field>
                  <Field label="Compra mínima">
                    {(props) => (
                      <Input {...props} type="number" min="1" value={form.catalogMinQty} onChange={(e) => set("catalogMinQty", e.target.value)} placeholder="1" />
                    )}
                  </Field>
                </>
              )}
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Vas a cargar <strong className="text-foreground">{form.name}</strong>: {form.currentStock || 0} unidades a {moneyFormatter.format(Number(form.sellingPrice) || 0)}.
          </p>
        </div>
      )}
    </Modal>
  );
}
