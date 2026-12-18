"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, ITEMS_PER_PAGE } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TutorialTip } from "@/components/ui/tutorial";
import { TrendBars } from "@/components/finance/trend-bars";
import { QuickExpenseModal } from "@/components/expenses/quick-expense-modal";
import {
  expenseConfirmation, removeExpense, saveExpense, type ExpenseDraft,
} from "@/lib/expense-client";
import {
  EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, EXPENSE_PAYMENT_LABELS,
} from "@/lib/expense-categories";
import { friendlyError } from "@/lib/friendly-error";
import { moneyFormatter } from "@/lib/format";
import {
  Pencil, Plus, ReceiptText, Trash2, TrendingUp, TrendingDown, Wallet,
  BarChart3, Lock, History,
} from "lucide-react";

type Expense = ExpenseDraft & {
  id: string;
  notes: string | null;
};

type CloseRecord = {
  id: string;
  month: string;
  revenue: number;
  manualExpenses: number;
  purchases: number;
  netProfit: number;
  closedAt: string;
};

type Report = {
  month: string;
  previousMonth: string;
  current: {
    revenue: number;
    purchasesTotal: number;
    manualTotal: number;
    expensesTotal: number;
    netProfit: number;
    byCategory: Record<string, number>;
  };
  previous: {
    revenue: number;
    expensesTotal: number;
    netProfit: number;
  };
  variance: {
    revenue: number | null;
    expenses: number | null;
    profit: number | null;
  };
  tax: { deductible: number };
  closed: boolean;
  close: { revenue: number; netProfit: number } | null;
};

type TrendPoint = {
  month: string;
  revenue: number;
  expenses: number;
  netProfit: number;
};

const CATEGORY_TONES: Record<string, "muted" | "warning" | "success" | "danger" | "default"> = {
  RENT: "default", PAYROLL: "default", SERVICES: "warning",
  SUPPLIES: "default", MARKETING: "default", TRANSPORT: "default",
  TAXES: "danger", OTHER: "muted",
};

function currentMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(year, number - 1, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
}

function shortDate(date: string) {
  return new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString("es-AR", {
    day: "numeric", month: "short",
  });
}

function varianceText(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  const amount = Math.abs(value).toFixed(1).replace(/\.0$/, "");
  return `${value >= 0 ? "Subió" : "Bajó"} ${amount}% vs. el mes pasado`;
}

export default function ExpensesPage() {
  const { toast } = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalServer, setTotalServer] = useState(0);
  const loadedCountRef = useRef(0);

  const BATCH_SIZE = 50;

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [closing, setClosing] = useState(false);
  const [closes, setCloses] = useState<CloseRecord[]>([]);
  const [showCloses, setShowCloses] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant: "danger" | "warning" | "default";
    onConfirm: () => void;
  } | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setPage(1);
    loadedCountRef.current = 0;
    try {
      const [expRes, repRes, closeRes, trendRes] = await Promise.all([
        fetch(`/api/dashboard/expenses?month=${month}&limit=${BATCH_SIZE}&offset=0`),
        fetch(`/api/dashboard/expenses/report?month=${month}`),
        fetch(`/api/dashboard/expenses/close`),
        fetch(`/api/dashboard/expenses/trend`),
      ]);
      if (expRes.ok) {
        const data = await expRes.json();
        setExpenses(data.expenses ?? []);
        loadedCountRef.current = (data.expenses ?? []).length;
        setTotalServer(data.count ?? 0);
      }
      if (repRes.ok) setReport(await repRes.json());
      if (closeRes.ok) {
        const data = await closeRes.json();
        setCloses(data.closes ?? []);
      }
      if (trendRes.ok) {
        const data = await trendRes.json();
        setTrend(data.trend ?? []);
      }
    } catch {
      toast("No se pudo traer la información. Intentá de nuevo.", "error");
    } finally {
      setLoading(false);
    }
  }, [month, toast]);

  const fetchMoreExpenses = async () => {
    const offset = loadedCountRef.current;
    if (offset >= totalServer) return;
    try {
      const res = await fetch(`/api/dashboard/expenses?month=${month}&limit=${BATCH_SIZE}&offset=${offset}`);
      if (res.ok) {
        const data = await res.json();
        const list = data.expenses ?? [];
        setExpenses((prev) => [...prev, ...list]);
        loadedCountRef.current = offset + list.length;
        setTotalServer(data.count ?? totalServer);
      }
    } catch {
      toast(friendlyError("error de conexión"), "error");
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalPages = Math.ceil(totalServer / ITEMS_PER_PAGE);
  const paginatedExpenses = expenses.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    if (newPage * ITEMS_PER_PAGE > loadedCountRef.current && loadedCountRef.current < totalServer) {
      void fetchMoreExpenses();
    }
  };

  const isClosed = report?.closed ?? false;
  const current = report?.current;

  const openNew = () => {
    if (isClosed) return;
    setEditing(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
  };

  const handleSubmit = async (draft: ExpenseDraft) => {
    const id = await saveExpense(draft, editing?.id);
    if (draft.date.slice(0, 7) !== month) setMonth(draft.date.slice(0, 7));
    await fetchData();
    if (editing) {
      toast("Listo, cambié el gasto.", "success");
    } else {
      toast(expenseConfirmation(draft), "success", {
        label: "Deshacer",
        onClick: () => {
          void removeExpense(id)
            .then(() => {
              toast("Sacé ese gasto.", "success");
              void fetchData();
            })
            .catch((error) => toast(friendlyError(error), "error"));
        },
      });
    }
    return id;
  };

  const remove = (expense: Expense) => {
    setConfirmAction({
      title: "¿Borrar este gasto?",
      description: `Vas a borrar "${expense.description || "sin detalle"}" por ${moneyFormatter.format(expense.amount)}. Si te equivocaste, podés volver a anotarlo.`,
      confirmLabel: "Borrar gasto",
      variant: "danger",
      onConfirm: () => {
        void removeExpense(expense.id)
          .then(() => {
            toast("Listo, borré el gasto.", "success");
            void fetchData();
          })
          .catch((error) => toast(friendlyError(error), "error"));
      },
    });
  };

  const performCloseMonth = async () => {
    setClosing(true);
    try {
      const res = await fetch("/api/dashboard/expenses/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      });
      if (res.ok) {
        toast(`Listo, cerraste ${monthLabel(month)}.`, "success");
        await fetchData();
      } else {
        const data = await res.json().catch(() => ({}));
        toast(friendlyError(data.error, "No se pudo cerrar el mes."), "error");
      }
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setClosing(false);
    }
  };

  const closeCurrentMonth = () => {
    setConfirmAction({
      title: `¿Cerrar ${monthLabel(month)}?`,
      description:
        "Al cerrar el mes no se pueden cargar ni cambiar gastos de ese período. Tu resumen queda guardado para consultarlo después.",
      confirmLabel: "Sí, cerrar el mes",
      variant: "warning",
      onConfirm: () => void performCloseMonth(),
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-3xl font-bold tracking-tight">Gastos</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Anotá lo que gastaste y mirá cuánto te queda. Sin palabras raras.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
            Mes
            <input
              type="month"
              value={month}
              onChange={(event) => event.target.value && setMonth(event.target.value)}
              className="h-10 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary-light/70"
            />
          </label>
          <Button variant="ghost" onClick={() => setShowCloses((value) => !value)}>
            <History className="h-4 w-4" />
            {showCloses ? "Ocultar cierres" : "Cierres"}
          </Button>
          {isClosed ? (
            <Badge tone="warning" className="h-10 px-3 text-sm"><Lock className="mr-1.5 h-4 w-4" /> Mes cerrado</Badge>
          ) : (
            <Button variant="secondary" onClick={closeCurrentMonth} disabled={closing}>
              <Lock className="h-4 w-4" />
              {closing ? "Cerrando..." : "Cerrar mes"}
            </Button>
          )}
          <Button className="h-12 px-5 text-base" onClick={openNew} disabled={isClosed} title={isClosed ? "Este mes está cerrado" : ""}>
            <Plus className="h-5 w-5" />
            Anotar gasto
          </Button>
        </div>
      </div>

      <TutorialTip step="expense-intro" title="Anotar un gasto es rápido">
        Contame en qué se fue, cuánto pagaste y cuándo. El IVA y el método de pago quedan en “Más opciones”.
      </TutorialTip>

      {showCloses && (
        <Card className="card-hover border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" />
              Meses cerrados
            </CardTitle>
            <CardDescription>Resúmenes guardados de períodos ya cerrados.</CardDescription>
          </CardHeader>
          <CardContent>
            {closes.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Todavía no hay meses cerrados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-4">Mes</th>
                      <th className="py-2 pr-4">Entró</th>
                      <th className="py-2 pr-4">Gastos anotados</th>
                      <th className="py-2 pr-4">Compras</th>
                      <th className="py-2 pr-4">Quedó</th>
                      <th className="py-2 pr-4">Cerrado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {closes.map((record) => (
                      <tr key={record.id} className="border-b border-border/50 last:border-0">
                        <td className="py-2.5 pr-4 font-medium capitalize">{record.month}</td>
                        <td className="py-2.5 pr-4">{moneyFormatter.format(record.revenue)}</td>
                        <td className="py-2.5 pr-4">{moneyFormatter.format(record.manualExpenses)}</td>
                        <td className="py-2.5 pr-4">{moneyFormatter.format(record.purchases)}</td>
                        <td className={`py-2.5 pr-4 font-medium ${record.netProfit >= 0 ? "text-success" : "text-danger"}`}>
                          {moneyFormatter.format(record.netProfit)}
                        </td>
                        <td className="py-2.5 pr-4 text-muted-foreground">
                          {new Date(record.closedAt).toLocaleDateString("es-AR")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          icon={TrendingUp}
          label="Entró por ventas"
          value={current?.revenue ?? 0}
          variance={report?.variance.revenue}
        />
        <MetricCard
          icon={TrendingDown}
          label="Salió"
          note="Gastos anotados y compras."
          value={current?.expensesTotal ?? 0}
          variance={report?.variance.expenses}
          positiveIsGood={false}
        />
        <MetricCard
          icon={Wallet}
          label="Quedó"
          note="Lo que vendiste menos lo que gastaste."
          value={current?.netProfit ?? 0}
          variance={report?.variance.profit}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="card-hover lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                <ReceiptText className="h-5 w-5 text-primary" />
              </span>
              Tus gastos
            </CardTitle>
            <CardDescription className="text-sm">
              {expenses.length === 0
                ? "Todavía no anotaste gastos este mes."
                : `${expenses.length} gasto${expenses.length === 1 ? "" : "s"} · ${moneyFormatter.format(current?.manualTotal ?? 0)} anotados`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Cargando tus gastos...</p>
            ) : paginatedExpenses.length === 0 ? (
              <>
                <EmptyState
                  icon={ReceiptText}
                  title="Todavía no gastaste nada este mes"
                  description="Cuando pagues alquiler, insumos o cualquier otra cosa, anotalo acá."
                />
                <div className="mt-3 flex justify-center">
                  <Button onClick={openNew} disabled={isClosed}>
                    <Plus className="h-4 w-4" /> Anotar el primer gasto
                  </Button>
                </div>
              </>
            ) : (
              <>
                {/* En el celular, tarjetas: nada de scrollear hacia los lados. */}
                <div className="space-y-3 md:hidden">
                  {paginatedExpenses.map((expense) => (
                    <div key={expense.id} className="rounded-2xl border border-border bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-base font-bold leading-6">{expense.description || "Gasto"}</p>
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            {shortDate(expense.date)} · {EXPENSE_CATEGORY_LABELS[expense.category] ?? expense.category}
                          </p>
                        </div>
                        <p className="shrink-0 text-lg font-bold text-foreground">{moneyFormatter.format(expense.amount)}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge tone={CATEGORY_TONES[expense.category] ?? "default"}>
                          {EXPENSE_CATEGORY_LABELS[expense.category] ?? expense.category}
                        </Badge>
                        <Badge tone="muted">{EXPENSE_PAYMENT_LABELS[expense.paymentMethod] ?? expense.paymentMethod}</Badge>
                        {expense.recurring && <Badge tone="warning">Todos los meses</Badge>}
                      </div>
                      <div className="mt-3 flex gap-2 border-t border-border pt-3">
                        <Button variant="secondary" className="h-11 flex-1" onClick={() => { setEditing(expense); setShowModal(true); }} disabled={isClosed}>
                          <Pencil className="h-4 w-4" /> Editar
                        </Button>
                        <Button variant="ghost" className="h-11" onClick={() => remove(expense)} disabled={isClosed}>
                          <Trash2 className="h-4 w-4 text-danger" /> Borrar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-4">Gasto</th>
                        <th className="py-2 pr-4">Cuándo</th>
                        <th className="py-2 pr-4">Monto</th>
                        <th className="py-2 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedExpenses.map((expense) => (
                        <tr key={expense.id} className="border-b border-border/50 last:border-0">
                          <td className="py-3 pr-4">
                            <div className="font-semibold">{expense.description || "Gasto"}</div>
                            <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                              <Badge tone={CATEGORY_TONES[expense.category] ?? "default"}>
                                {EXPENSE_CATEGORY_LABELS[expense.category] ?? expense.category}
                              </Badge>
                              <span>{EXPENSE_PAYMENT_LABELS[expense.paymentMethod] ?? expense.paymentMethod}</span>
                              {expense.taxRate > 0 && <span>IVA {expense.taxRate}%</span>}
                              {expense.recurring && <span>· Todos los meses</span>}
                            </div>
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-muted-foreground">{shortDate(expense.date)}</td>
                          <td className="whitespace-nowrap py-3 pr-4 font-bold">{moneyFormatter.format(expense.amount)}</td>
                          <td className="py-3 text-right">
                            <Button variant="ghost" className="h-9" onClick={() => { setEditing(expense); setShowModal(true); }} disabled={isClosed} aria-label="Editar gasto">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" className="h-9" onClick={() => remove(expense)} disabled={isClosed} aria-label="Borrar gasto">
                              <Trash2 className="h-4 w-4 text-danger" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="mt-4 flex justify-center">
                    <Pagination page={page} totalPages={totalPages} onPageChange={handlePageChange} />
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                <Wallet className="h-5 w-5 text-primary" />
              </span>
              ¿A dónde fue?
            </CardTitle>
            <CardDescription className="text-sm">Lo que gastaste este mes, en palabras.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!current || Object.keys(current.byCategory).length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay gastos anotados.</p>
            ) : (
              EXPENSE_CATEGORIES.map((category) => {
                const value = current.byCategory[category.value];
                if (!value) return null;
                const percent = (value / (current.manualTotal || 1)) * 100;
                return (
                  <div key={category.value}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{category.label}</span>
                      <span className="shrink-0 font-bold">{moneyFormatter.format(value)}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, percent)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
            {current && (
              <div className="space-y-2 border-t border-border pt-3 text-sm">
                {report?.tax.deductible ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">IVA que podés deducir</span>
                    <span className="font-semibold">{moneyFormatter.format(report.tax.deductible)}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Total salido (gastos + compras)</span>
                  <span className="font-bold">{moneyFormatter.format(current.expensesTotal)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="card-hover">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </span>
            Entró y salió en los últimos 6 meses
          </CardTitle>
          <CardDescription className="text-sm">Cada barra muestra su número, sin pasar el mouse.</CardDescription>
        </CardHeader>
        <CardContent><TrendBars points={trend} /></CardContent>
      </Card>

      <QuickExpenseModal
        open={showModal}
        onClose={closeModal}
        onSubmit={handleSubmit}
        initial={editing}
        defaultMonth={month}
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title ?? ""}
        description={confirmAction?.description ?? ""}
        confirmLabel={confirmAction?.confirmLabel}
        variant={confirmAction?.variant ?? "danger"}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const action = confirmAction?.onConfirm;
          setConfirmAction(null);
          action?.();
        }}
      />
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  note,
  value,
  variance,
  positiveIsGood = true,
}: {
  icon: React.ElementType;
  label: string;
  note?: string;
  value: number;
  variance?: number | null;
  positiveIsGood?: boolean;
}) {
  const text = varianceText(variance);
  const good = variance != null && (variance >= 0) === positiveIsGood;

  return (
    <Card className="card-hover">
      <CardContent className="pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight text-foreground">{moneyFormatter.format(value)}</p>
        {note && <p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p>}
        {text && (
          <p className={`mt-2 text-sm font-semibold ${good ? "text-success" : "text-danger"}`}>{text}</p>
        )}
      </CardContent>
    </Card>
  );
}
