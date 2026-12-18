import { EXPENSE_CATEGORY_LABELS } from "@/lib/expense-categories";
import { friendlyError } from "@/lib/friendly-error";

export type ExpenseDraft = {
  amount: number;
  category: string;
  description: string;
  date: string;
  recurring: boolean;
  paymentMethod: string;
  taxRate: number;
};

export function expenseConfirmation(draft: ExpenseDraft): string {
  const category = EXPENSE_CATEGORY_LABELS[draft.category] ?? "gasto";
  const date = draft.date ? new Date(`${draft.date}T12:00:00`) : new Date();
  const when = new Date().toDateString() === date.toDateString()
    ? "de hoy"
    : `del ${date.toLocaleDateString("es-AR", { day: "numeric", month: "long" })}`;
  return `Listo. Anoté $ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(draft.amount)} de ${category} ${when}.`;
}

/** Guarda el gasto y devuelve el id para poder deshacer. */
export async function saveExpense(draft: ExpenseDraft, editingId?: string): Promise<string> {
  const response = await fetch(
    editingId ? `/api/dashboard/expenses/${editingId}` : "/api/dashboard/expenses",
    {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(friendlyError(data.error, "No se pudo guardar el gasto. Intentá de nuevo."));
  }
  return String(data.expense?.id ?? editingId ?? "");
}

export async function removeExpense(id: string): Promise<void> {
  const response = await fetch(`/api/dashboard/expenses/${id}`, { method: "DELETE" });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(friendlyError(data.error, "No se pudo borrar el gasto."));
  }
}
