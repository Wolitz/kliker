"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; priliv: number; odliv: number };
const fmt = (n: number) => `${Math.round(n).toLocaleString("sr-Latn-RS")} din`;

/** Prilivi i odlivi po mesecima, jedna osa. Tačne iznose daje tabela ispod grafikona. */
export function MonthChart({ data }: { data: Point[] }) {
  return (
    <div>
      <div className="mb-2 flex gap-5 text-[12.5px] text-muted">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: "var(--series-1)" }} />Stiglo</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: "var(--series-2)" }} />Plaćeno</span>
      </div>
      <div className="h-[260px]" role="img" aria-label="Prilivi i odlivi po mesecima">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--line-strong)" }} tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} tickFormatter={(v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("sr-Latn-RS")} mil` : v >= 1000 ? `${Math.round(v / 1000)} hilj` : String(v))} />
            <Tooltip cursor={{ fill: "var(--sunken)" }} formatter={(v, name) => [fmt(Number(v)), name === "priliv" ? "Stiglo" : "Plaćeno"]}
              contentStyle={{ background: "var(--panel-solid)", border: "1px solid var(--line)", borderRadius: 12, fontSize: 13, color: "var(--fg)" }} labelStyle={{ color: "var(--muted)" }} itemStyle={{ color: "var(--fg)" }} />
            <Bar dataKey="priliv" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false} />
            <Bar dataKey="odliv" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
