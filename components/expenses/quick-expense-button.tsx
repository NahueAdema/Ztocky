"use client";

import { useState } from "react";
import { ReceiptText } from "lucide-react";

import { QuickExpenseModal } from "@/components/expenses/quick-expense-modal";
import { useToast } from "@/components/ui/toast";
import {
  expenseConfirmation, removeExpense, saveExpense, type ExpenseDraft,
} from "@/lib/expense-client";
import { friendlyError } from "@/lib/friendly-error";

/** Botón del Inicio que abre la misma alta de 3 preguntas que Gastos y Finanzas. */
export function QuickExpenseButton() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (draft: ExpenseDraft) => {
    const id = await saveExpense(draft);
    toast(expenseConfirmation(draft), "success", {
      label: "Deshacer",
      onClick: () => {
        void removeExpense(id)
          .then(() => toast("Sacé ese gasto.", "success"))
          .catch((error) => toast(friendlyError(error), "error"));
      },
    });
    return id;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex flex-col items-center gap-2 rounded-xl border border-border p-4 text-center transition hover:border-primary/40 hover:bg-primary-light/20"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <ReceiptText className="h-5 w-5 text-primary" aria-hidden />
        </div>
        <span className="text-xs font-semibold">Anotar gasto</span>
      </button>
      <QuickExpenseModal open={open} onClose={() => setOpen(false)} onSubmit={handleSubmit} />
    </>
  );
}
