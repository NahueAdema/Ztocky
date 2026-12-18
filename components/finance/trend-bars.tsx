import { moneyFormatter } from "@/lib/format";

type TrendPoint = {
  month: string;
  revenue: number;
  expenses: number;
};

function shortMoney(value: number): string {
  if (value >= 1_000_000) return `$ ${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (value >= 1000) return `$ ${Math.round(value / 1000)}k`;
  return moneyFormatter.format(value);
}

/** Barras con el número escrito: nadie tiene que pasar el mouse para entender el gráfico. */
export function TrendBars({ points }: { points: TrendPoint[] }) {
  if (points.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay datos de otros meses.</p>;
  }

  const max = Math.max(...points.map((point) => Math.max(point.revenue, point.expenses)), 1);

  return (
    <div>
      <div className="flex h-52 items-end gap-1.5 sm:gap-4">
        {points.map((point) => {
          const label = new Date(`${point.month}-01`).toLocaleDateString("es-AR", { month: "short" });
          const full = new Date(`${point.month}-01`).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
          return (
            <div key={point.month} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <div className="flex h-36 w-full flex-col items-center justify-end gap-1">
                <span className="truncate text-xs font-bold text-primary" title={`Entró: ${moneyFormatter.format(point.revenue)}`}>
                  {shortMoney(point.revenue)}
                </span>
                <div
                  className="w-3/5 min-h-[3px] rounded-t-md bg-primary transition-all duration-500 sm:w-4/5"
                  style={{ height: point.revenue > 0 ? `${Math.max((point.revenue / max) * 100, 4)}%` : "3px" }}
                />
                <div
                  className="w-3/5 min-h-[3px] rounded-b-md bg-amber-500 transition-all duration-500 sm:w-4/5"
                  style={{ height: point.expenses > 0 ? `${Math.max((point.expenses / max) * 100, 4)}%` : "3px" }}
                />
                <span className="truncate text-xs font-bold text-amber-700" title={`Salió: ${moneyFormatter.format(point.expenses)}`}>
                  {shortMoney(point.expenses)}
                </span>
              </div>
              <span className="w-full truncate text-center text-xs font-semibold capitalize text-muted-foreground" title={full}>
                {label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3 text-xs font-medium text-muted-foreground">
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Entró (ventas)</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Salió (gastos)</span>
      </div>
    </div>
  );
}
