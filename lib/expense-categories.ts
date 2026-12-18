/** Nombres en palabras de comercio, no de sistema. Se usan en Gastos, Finanzas y alta rápida. */
export const EXPENSE_CATEGORIES = [
  { value: "RENT", label: "Alquiler" },
  { value: "PAYROLL", label: "Sueldos" },
  { value: "SERVICES", label: "Servicios" },
  { value: "SUPPLIES", label: "Insumos" },
  { value: "MARKETING", label: "Marketing" },
  { value: "TRANSPORT", label: "Transporte" },
  { value: "TAXES", label: "Impuestos" },
  { value: "OTHER", label: "Otro" },
] as const;

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((category) => [category.value, category.label]),
);

export const EXPENSE_PAYMENT_LABELS: Record<string, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
  OTHER: "Otro",
};

export const EXPENSE_TAX_RATES = [0, 10.5, 21, 27] as const;
