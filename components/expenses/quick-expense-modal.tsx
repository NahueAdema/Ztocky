"use client";

import { useEffect, useState } from "react";
import {
  Building2, CalendarDays, ChevronLeft, ChevronRight, Ellipsis, Landmark,
  Megaphone, Package, Truck, Users, Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ExampleHint } from "@/components/ui/example-hint";
import {
  EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, EXPENSE_PAYMENT_LABELS, EXPENSE_TAX_RATES,
} from "@/lib/expense-categories";
import type { ExpenseDraft } from "@/lib/expense-client";
import { moneyFormatter } from "@/lib/format";
import { friendlyError } from "@/lib/friendly-error";

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  RENT: Building2,
  PAYROLL: Users,
  SERVICES: Zap,
  SUPPLIES: Package,
  MARKETING: Megaphone,
  TRANSPORT: Truck,
  TAXES: Landmark,
  OTHER: Ellipsis,
};

const emptyForm: ExpenseDraft = {
  amount: 0,
  category: "",
  description: "",
  date: "",
  recurring: false,
  paymentMethod: "CASH",
  taxRate: 0,
};

type DateMode = "today" | "yesterday" | "custom";

function toDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftedDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateInput(date);
}

function detectDateMode(date: string): DateMode {
  if (!date || date === shiftedDate(0)) return "today";
  if (date === shiftedDate(-1)) return "yesterday";
  return "custom";
}

interface QuickExpenseModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (draft: ExpenseDraft) => Promise<string>;
  initial?: (Partial<ExpenseDraft> & { id?: string }) | null;
  defaultMonth?: string;
}

/** Alta/edición de gasto en tres preguntas: qué, cuánto y cuándo. */
export function QuickExpenseModal({
  open,
  onClose,
  onSubmit,
  initial = null,
  defaultMonth,
}: QuickExpenseModalProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ExpenseDraft>(emptyForm);
  const [dateMode, setDateMode] = useState<DateMode>("today");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    if (!open) return;
    const fallbackDate = defaultMonth && defaultMonth !== toDateInput(new Date()).slice(0, 7)
      ? `${defaultMonth}-01`
      : shiftedDate(0);
    const nextDate = initial?.date || fallbackDate;
    setForm({
      amount: initial?.amount ?? 0,
      category: initial?.category ?? "",
      description: initial?.description ?? "",
      date: nextDate,
      recurring: initial?.recurring ?? false,
      paymentMethod: initial?.paymentMethod ?? "CASH",
      taxRate: initial?.taxRate ?? 0,
    });
    setDateMode(detectDateMode(nextDate));
    setStep(0);
    setErrors({});
    setShowMore(false);
  }, [open, initial, defaultMonth]);

  const set = <K extends keyof ExpenseDraft>(key: K, value: ExpenseDraft[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const chooseDateMode = (mode: DateMode) => {
    setDateMode(mode);
    if (mode !== "custom") {
      set("date", mode === "today" ? shiftedDate(0) : shiftedDate(-1));
      setErrors((prev) => ({ ...prev, date: "" }));
    }
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 0 && !form.category) next.category = "Elegí en qué se fue el dinero.";
    if (step === 1 && (!Number.isFinite(form.amount) || form.amount <= 0)) {
      next.amount = "Poné cuánto pagaste. Tiene que ser más que cero.";
    }
    if (step === 2 && !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      next.date = "Elegí la fecha del gasto.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const nextStep = () => {
    if (validateStep()) setStep((current) => current + 1);
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        amount: Math.round(form.amount * 100) / 100,
        description: form.description.trim() || EXPENSE_CATEGORY_LABELS[form.category] || "Gasto",
      });
      onClose();
    } catch (error) {
      setErrors({ general: friendlyError(error, "No se pudo guardar el gasto. Intentá de nuevo.") });
    } finally {
      setSubmitting(false);
    }
  };

  const title = step === 0 ? "¿En qué se fue?" : step === 1 ? "¿Cuánto pagaste?" : "¿Cuándo fue?";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial?.id ? "Editar gasto" : title}
      description={`Paso ${step + 1} de 3 · Podés completar el resto después.`}
      footer={
        <div className="flex items-center justify-between gap-2">
          <div>
            {step > 0 && (
              <Button variant="ghost" onClick={() => { setErrors({}); setStep((current) => current - 1); }}>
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
              <Button onClick={submit} disabled={submitting} className="px-5">
                {submitting ? "Guardando..." : initial?.id ? "Guardar cambios" : "Anotar gasto"}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="mb-5 flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((index) => (
          <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-primary" : "bg-muted"}`} />
        ))}
      </div>

      {errors.general && (
        <p role="alert" className="mb-4 rounded-lg bg-danger-light px-3 py-2 text-sm font-medium text-danger">
          {errors.general}
        </p>
      )}

      {step === 0 && (
        <div>
          <p className="mb-3 text-sm leading-6 text-muted-foreground">Elegí lo que más se parezca.</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {EXPENSE_CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category.value] ?? Ellipsis;
              const selected = form.category === category.value;
              return (
                <button
                  key={category.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => set("category", category.value)}
                  className={`flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-sm font-semibold transition ${
                    selected
                      ? "border-primary bg-primary-light/70 text-primary-dark ring-2 ring-primary-light"
                      : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary-light/20"
                  }`}
                >
                  <Icon className="h-6 w-6" aria-hidden />
                  {category.label}
                </button>
              );
            })}
          </div>
          {errors.category && <p role="alert" className="mt-3 text-sm font-medium text-danger">{errors.category}</p>}
        </div>
      )}

      {step === 1 && (
        <Field
          label="¿Cuánto pagaste?"
          required
          hint="Total pagado, IVA incluido."
          error={errors.amount}
        >
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.amount || ""}
              onChange={(event) => set("amount", Number(event.target.value))}
              placeholder="Ej: 85000"
              autoFocus
              className="h-16 text-2xl font-bold"
            />
          )}
        </Field>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">Elegí el día</p>
            <div className="grid grid-cols-3 gap-2">
              {([
                { mode: "today", label: "Hoy" },
                { mode: "yesterday", label: "Ayer" },
                { mode: "custom", label: "Otra fecha" },
              ] as { mode: DateMode; label: string }[]).map((option) => (
                <button
                  key={option.mode}
                  type="button"
                  aria-pressed={dateMode === option.mode}
                  onClick={() => chooseDateMode(option.mode)}
                  className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-2 text-sm font-semibold transition ${
                    dateMode === option.mode
                      ? "border-primary bg-primary-light/70 text-primary-dark"
                      : "border-border bg-card hover:bg-muted/50"
                  }`}
                >
                  {option.mode === "custom" && <CalendarDays className="h-4 w-4" aria-hidden />}
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {dateMode === "custom" && (
            <Field label="Fecha del gasto" error={errors.date}>
              {(props) => (
                <Input
                  {...props}
                  type="date"
                  value={form.date}
                  onChange={(event) => set("date", event.target.value)}
                />
              )}
            </Field>
          )}

          <label className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm font-semibold text-foreground">
            <input
              type="checkbox"
              checked={form.recurring}
              onChange={(event) => set("recurring", event.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            Se repite todos los meses
            <span className="block text-xs font-normal text-muted-foreground">Para alquiler, sueldos y otros gastos fijos.</span>
          </label>

          <div className="rounded-xl border border-border">
            <button
              type="button"
              onClick={() => setShowMore((value) => !value)}
              aria-expanded={showMore}
              className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left text-sm font-semibold text-primary"
            >
              Más opciones
              <span className="text-xs font-medium">{showMore ? "Ocultar" : "IVA, pago y detalle"}</span>
            </button>
            {showMore && (
              <div className="space-y-4 border-t border-border px-4 py-4">
                <Field label="Detalle (opcional)" hint="Ej: Alquiler de enero.">
                  {(props) => (
                    <Input
                      {...props}
                      value={form.description}
                      onChange={(event) => set("description", event.target.value)}
                      placeholder="Escribí algo para reconocerlo después"
                    />
                  )}
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="IVA" hint="Si no sabés, dejalo sin IVA.">
                    {(props) => (
                      <Select
                        {...props}
                        value={form.taxRate}
                        onChange={(event) => set("taxRate", Number(event.target.value))}
                      >
                        {EXPENSE_TAX_RATES.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate === 0 ? "Sin IVA (0%)" : `${rate}%`}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <ExampleHint>Ej: si pagaste $121 con 21% de IVA, el IVA son $21 y el precio sin IVA, $100.</ExampleHint>
                  <Field label="Cómo pagaste">
                    {(props) => (
                      <Select
                        {...props}
                        value={form.paymentMethod}
                        onChange={(event) => set("paymentMethod", event.target.value)}
                      >
                        {Object.entries(EXPENSE_PAYMENT_LABELS).map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
                {form.taxRate > 0 && form.amount > 0 && (
                  <p className="rounded-lg bg-primary-light/40 px-3 py-2 text-xs leading-5 text-primary-dark">
                    De {moneyFormatter.format(form.amount)}: {moneyFormatter.format(form.amount / (1 + form.taxRate / 100))} sin IVA y {moneyFormatter.format(form.amount - form.amount / (1 + form.taxRate / 100))} de IVA.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
