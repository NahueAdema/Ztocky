"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TutorialTip } from "@/components/ui/tutorial";
import { useToast } from "@/components/ui/toast";
import { TrendBars } from "@/components/finance/trend-bars";
import { QuickExpenseModal } from "@/components/expenses/quick-expense-modal";
import {
  expenseConfirmation, removeExpense, saveExpense, type ExpenseDraft,
} from "@/lib/expense-client";
import {
  EXPENSE_CATEGORY_LABELS, EXPENSE_PAYMENT_LABELS,
} from "@/lib/expense-categories";
import { friendlyError } from "@/lib/friendly-error";
import { moneyFormatter } from "@/lib/format";
import {
  ArrowDownRight, ArrowUpRight, CalendarDays, CreditCard, Landmark,
  Lock, Plus, ReceiptText, ShoppingBasket, Wallet,
} from "lucide-react";

type FinanceOverview = {
  revenue: number;
  transactionCount: number;
  averageTicket: number;
  purchasesTotal: number;
  manualTotal: number;
  expensesTotal: number;
  netProfit: number;
  margin: number;
  revenueByMethod: Record<string, number>;
  expensesByCategory: Record<string, number>;
  expensesByPayment: Record<string, number>;
};

type TrendPoint = {
  month: string;
  revenue: number;
  expenses: number;
  netProfit: number;
};

type FinanzasRes = {
  month: string;
  previousMonth: string;
  current: FinanceOverview;
  previous: FinanceOverview;
  closed: boolean;
  trend: TrendPoint[];
};

const SALE_PAYMENT_LABELS: Record<string, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
  ACCOUNT: "Cuenta corriente",
};

function currentMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(year, number - 1, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
}

function varianceText(value: number | null) {
  if (value == null || !Number.isFinite(value)) return null;
  const amount = Math.abs(value).toFixed(1).replace(/\.0$/, "");
  return `${value >= 0 ? "Subió" : "Bajó"} ${amount}% vs. el mes pasado`;
}

export default function FinanzasPage() {
  const { toast } = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<FinanzasRes | null>(null);
  const [loading, setLoading] = useState(true);
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/finanzas?month=${month}`);
      if (res.ok) {
        setData(await res.json());
      } else {
        toast("No se pudo traer el resumen. Intentá de nuevo.", "error");
      }
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setLoading(false);
    }
  }, [month, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const current = data?.current;
  const previous = data?.previous;

  const pct = (value: number, previousValue: number) => {
    if (!previousValue) return null;
    return ((value - previousValue) / Math.abs(previousValue)) * 100;
  };

  const revenueVar = pct(current?.revenue ?? 0, previous?.revenue ?? 0);
  const expensesVar = pct(current?.expensesTotal ?? 0, previous?.expensesTotal ?? 0);
  const profitVar = pct(current?.netProfit ?? 0, previous?.netProfit ?? 0);

  const handleExpense = async (draft: ExpenseDraft) => {
    const id = await saveExpense(draft);
    if (draft.date.slice(0, 7) !== month) setMonth(draft.date.slice(0, 7));
    await fetchData();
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
    return id;
  };

  const isEmpty = current && current.revenue === 0 && current.expensesTotal === 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-3xl font-bold tracking-tight">Cómo va mi negocio</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Tres números y una explicación. Sin contabilidad.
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
          <Link
            href="/dashboard/expenses"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 bg-card px-4 text-sm font-medium transition hover:bg-muted/60"
          >
            <ReceiptText className="h-4 w-4" aria-hidden /> Ver gastos
          </Link>
          <Button
            className="h-12 px-5 text-base"
            onClick={() => setShowExpenseModal(true)}
            disabled={data?.closed}
            title={data?.closed ? "Este mes está cerrado" : ""}
          >
            <Plus className="h-5 w-5" /> Anotar gasto
          </Button>
        </div>
      </div>

      {data?.closed && (
        <div className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning-light/50 p-4 text-sm leading-6">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <span>
            <strong className="capitalize">{monthLabel(month)}</strong> está cerrado. Lo que ves es el resumen guardado; ya no se puede cambiar.
          </span>
        </div>
      )}

      <TutorialTip step="finance-intro" title="Esto se lee rápido">
       <strong>Entró</strong> es lo que cobraste, <strong>Salió</strong> lo que gastaste y <strong>Quedó</strong> la diferencia. Abajo ves a dónde fue tu dinero.
      </TutorialTip>

      {loading && !data ? (
        <Card className="card-hover">
          <CardContent className="py-16 text-center text-sm text-muted-foreground">Trayendo tus números...</CardContent>
        </Card>
      ) : (
        <>
          {isEmpty && (
            <Card className="card-hover border-primary/25 bg-primary-light/30">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-base font-bold text-primary-dark">Todavía no hay movimientos este mes</p>
                  <p className="mt-1 text-sm leading-6 text-foreground/80">
                    Registrá una venta o anotá un gasto para empezar a ver cómo va tu negocio.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    href="/dashboard/pos"
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 bg-card px-4 text-sm font-medium transition hover:bg-muted/60"
                  >
                    <ShoppingBasket className="h-4 w-4" aria-hidden /> Ir a vender
                  </Link>
                  <Button onClick={() => setShowExpenseModal(true)} disabled={data?.closed}>
                    <Plus className="h-4 w-4" /> Anotar gasto
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Resumen del mes">
            <BigNumber
              label="Entró"
              note="Lo que cobraste por tus ventas."
              value={current?.revenue ?? 0}
              variance={revenueVar}
            />
            <BigNumber
              label="Salió"
              note="Gastos anotados y compras a proveedores."
              value={current?.expensesTotal ?? 0}
              variance={expensesVar}
              positiveIsGood={false}
            />
            <BigNumber
              label="Quedó"
              note="Lo que vendiste menos lo que gastaste."
              value={current?.netProfit ?? 0}
              variance={profitVar}
            />
          </section>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <span className="text-muted-foreground">
              Ganancia por cada $100 vendidos: <strong className="text-base text-foreground">{(current?.margin ?? 0).toFixed(1)}%</strong>
            </span>
            <span className="text-muted-foreground">
              Venta promedio: <strong className="text-base text-foreground">{moneyFormatter.format(current?.averageTicket ?? 0)}</strong>
            </span>
          </div>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="card-hover lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                    <Wallet className="h-5 w-5 text-primary" aria-hidden />
                  </span>
                  ¿A dónde fue tu dinero?
                </CardTitle>
                <CardDescription className="text-sm">Cada gasto, con su nombre y su número.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {current && (Object.keys(current.expensesByCategory).length > 0 || current.purchasesTotal > 0) ? (
                  <>
                    {Object.entries(current.expensesByCategory)
                      .sort((a, b) => b[1] - a[1])
                      .map(([category, amount]) => {
                        const percent = (amount / (current.expensesTotal || 1)) * 100;
                        return (
                          <div key={category}>
                            <div className="flex items-center justify-between gap-3 text-sm">
                              <span className="font-medium">{EXPENSE_CATEGORY_LABELS[category] ?? category}</span>
                              <span className="shrink-0 font-bold">{moneyFormatter.format(amount)}</span>
                            </div>
                            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, percent)}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    {current.purchasesTotal > 0 && (
                      <div>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="font-medium">Compras a proveedores</span>
                          <span className="shrink-0 font-bold">{moneyFormatter.format(current.purchasesTotal)}</span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{ width: `${Math.min(100, (current.purchasesTotal / (current.expensesTotal || 1)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Todavía no hay gastos anotados este mes.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="card-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                    <Landmark className="h-5 w-5 text-primary" aria-hidden />
                  </span>
                  ¿Cómo te pagaron?
                </CardTitle>
                <CardDescription className="text-sm">
                  {current?.transactionCount ?? 0} venta{current?.transactionCount === 1 ? "" : "s"} este mes.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {current && current.revenue > 0 ? (
                  Object.entries(current.revenueByMethod)
                    .sort((a, b) => b[1] - a[1])
                    .map(([method, amount]) => {
                      const percent = (amount / (current.revenue || 1)) * 100;
                      return (
                        <div key={method}>
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="flex items-center gap-2 font-medium">
                              <MethodIcon method={method} />
                              {SALE_PAYMENT_LABELS[method] ?? method}
                            </span>
                            <span className="shrink-0 font-bold">{moneyFormatter.format(amount)}</span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, percent)}%` }} />
                          </div>
                        </div>
                      );
                    })
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">Todavía no te pagaron este mes.</p>
                )}
              </CardContent>
            </Card>
          </section>

          <Card className="card-hover">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                  <CalendarDays className="h-5 w-5 text-primary" aria-hidden />
                </span>
                Entró y salió en los últimos 6 meses
              </CardTitle>
              <CardDescription className="text-sm">Los valores están escritos en cada barra.</CardDescription>
            </CardHeader>
            <CardContent><TrendBars points={data?.trend ?? []} /></CardContent>
          </Card>

          {current && Object.keys(current.expensesByPayment).length > 0 && (
            <Card className="card-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                    <CreditCard className="h-5 w-5 text-primary" aria-hidden />
                  </span>
                  ¿Cómo pagaste los gastos?
                </CardTitle>
                <CardDescription className="text-sm">Solo los gastos que anotaste a mano.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                {Object.entries(current.expensesByPayment)
                  .sort((a, b) => b[1] - a[1])
                  .map(([method, amount]) => (
                    <div key={method} className="rounded-xl border border-border p-4">
                      <p className="text-sm font-medium text-muted-foreground">
                        {EXPENSE_PAYMENT_LABELS[method] ?? method}
                      </p>
                      <p className="mt-1 text-xl font-bold">{moneyFormatter.format(amount)}</p>
                    </div>
                  ))}
              </CardContent>
            </Card>
          )}

        </>
      )}

      <QuickExpenseModal
        open={showExpenseModal}
        onClose={() => setShowExpenseModal(false)}
        onSubmit={handleExpense}
        defaultMonth={month}
      />
    </div>
  );
}

function MethodIcon({ method }: { method: string }) {
  if (method === "CASH") return <Wallet className="h-4 w-4 text-success" aria-hidden />;
  if (method === "CARD") return <CreditCard className="h-4 w-4 text-primary" aria-hidden />;
  if (method === "TRANSFER") return <Landmark className="h-4 w-4 text-primary" aria-hidden />;
  return <ReceiptText className="h-4 w-4 text-muted-foreground" aria-hidden />;
}

function BigNumber({
  label,
  note,
  value,
  variance,
  positiveIsGood = true,
}: {
  label: string;
  note: string;
  value: number;
  variance?: number | null;
  positiveIsGood?: boolean;
}) {
  const text = varianceText(variance ?? null);
  const good = variance != null && (variance >= 0) === positiveIsGood;

  return (
    <Card className="card-hover">
      <CardContent className="p-5 sm:p-6">
        <p className="text-base font-semibold text-foreground">{label}</p>
        <p className="mt-2 break-words text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {moneyFormatter.format(value)}
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{note}</p>
        {text && (
          <p className={`mt-3 flex items-center gap-1.5 text-sm font-semibold ${good ? "text-success" : "text-danger"}`}>
            {variance != null && (variance >= 0
              ? <ArrowUpRight className="h-4 w-4" aria-hidden />
              : <ArrowDownRight className="h-4 w-4" aria-hidden />)}
            {text}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
