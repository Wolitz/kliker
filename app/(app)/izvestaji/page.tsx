import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { now } from "@/lib/clock";
import { catLabel } from "@/lib/categories";
import { feesWithState } from "@/lib/data";
import { periodRange, recentPeriods } from "@/lib/fees";
import { cap, money, periodLabel, periodOf } from "@/lib/format";
import { link, params, type SP } from "@/lib/params";
import { sum } from "@/lib/utils";
import { Chips, PageHeader, Section, Summary } from "@/components/ui/basics";
import { MonthChart } from "@/components/month-chart";

export const metadata: Metadata = { title: "Izveštaji" };

export default async function Izvestaji({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const ref = now();
  const periods = recentPeriods(ref, 4).reverse();
  const period = p.p && periods.includes(p.p) ? p.p : periods[periods.length - 1]!;
  const [tx, fees, attendance] = await Promise.all([
    db.transaction.findMany({ where: { deletedAt: null, state: "placeno", date: { gte: periodRange(periods[0]!).from } } }),
    feesWithState({}, ref),
    db.attendance.findMany({ where: { date: { gte: periodRange(period).from, lt: periodRange(period).to } } }),
  ]);
  const months = periods.map((m) => {
    const mine = tx.filter((t) => periodOf(t.date) === m);
    const f = fees.filter((x) => x.period === m);
    const charged = sum(f.map((x) => x.amountPara)), paid = sum(f.map((x) => Math.min(x.st.paid, x.amountPara)));
    return { m, priliv: sum(mine.filter((t) => t.direction === "priliv").map((t) => t.amountPara)), odliv: sum(mine.filter((t) => t.direction === "odliv").map((t) => t.amountPara)), charged, paid };
  }).filter((x) => x.priliv || x.odliv || x.charged);
  const cur = tx.filter((t) => periodOf(t.date) === period);
  const group = (dir: string) => Object.entries(cur.filter((t) => t.direction === dir).reduce<Record<string, number>>((a, t) => ({ ...a, [t.category]: (a[t.category] ?? 0) + t.amountPara }), {})).sort((a, b) => b[1] - a[1]);
  const out = group("odliv"), inn = group("priliv");
  const outTotal = sum(out.map((x) => x[1])), inTotal = sum(inn.map((x) => x[1]));
  const present = attendance.filter((a) => a.status === "prisutan").length;
  const children = new Set(fees.filter((f) => f.period === period).map((f) => f.childId)).size;

  return (
    <>
      <PageHeader title="Izveštaji" subtitle="Koliko je stiglo, koliko je plaćeno i na šta. Računa se samo ono što je zaista plaćeno." />
      <Section title="Prilivi i odlivi po mesecima">
        <MonthChart data={months.map((x) => ({ label: cap(periodLabel(x.m, true)), priliv: x.priliv / 100, odliv: x.odliv / 100 }))} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead><tr className="text-left text-faint">{["Mesec", "Stiglo", "Plaćeno", "Razlika", "Naplata boravka"].map((h, i) => <th key={h} className={`border-b border-line py-2 font-normal ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>
              {months.map((x) => (
                <tr key={x.m} className="border-b border-line last:border-0">
                  <td className="py-2"><Link className="hover:underline" href={`/transakcije?p=${x.m}`}>{cap(periodLabel(x.m))}</Link></td>
                  <td className="tabular py-2 text-right">{money(x.priliv)}</td><td className="tabular py-2 text-right">{money(x.odliv)}</td>
                  <td className={`tabular py-2 text-right ${x.priliv - x.odliv < 0 ? "text-bad" : ""}`}>{money(x.priliv - x.odliv)}</td>
                  <td className="tabular py-2 text-right text-muted">{x.charged ? `${Math.round((x.paid / x.charged) * 100)}% (${money(x.paid)} od ${money(x.charged)})` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-3"><h2 className="text-[17px] font-medium">{cap(periodLabel(period))} u brojkama</h2><Chips items={periods.map((m) => ({ label: periodLabel(m, true), href: link("/izvestaji", p, { p: m }), active: m === period }))} /></div>
      <Summary items={[
        { label: "Stiglo", value: money(inTotal) }, { label: "Plaćeno", value: money(outTotal) },
        { label: "Trošak po detetu", value: children ? money(Math.round(outTotal / children / 100) * 100) : "–", sub: children ? `${children} dece` : undefined },
        { label: "Hrana po obroku", value: present ? money(Math.round((out.find((x) => x[0] === "hrana")?.[1] ?? 0) / present / 100) * 100) : "–", sub: present ? `${present} upisanih dolazaka` : "prisustvo nije upisivano" },
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Na šta je otišao novac" rows={out} total={outTotal} period={period} colour="var(--series-2)" />
        <Bars title="Odakle je stigao novac" rows={inn} total={inTotal} period={period} colour="var(--series-1)" />
      </div>
    </>
  );
}

function Bars({ title, rows, total, period, colour }: { title: string; rows: [string, number][]; total: number; period: string; colour: string }) {
  return (
    <Section title={title}>
      {rows.length ? (
        <ul className="flex flex-col gap-3">
          {rows.map(([c, v]) => (
            <li key={c}>
              <Link href={`/transakcije?p=${period}&k=${c}`} className="group block" title={`${catLabel(c)}: ${money(v)}`}>
                <span className="flex justify-between gap-3 text-[13px]"><span className="group-hover:underline">{catLabel(c)}</span><span className="tabular text-muted">{money(v)} · {Math.round((v / total) * 100)}%</span></span>
                <span className="mt-1.5 block h-2 rounded-full bg-sunken"><span className="block h-full rounded-full" style={{ width: `${Math.max(1.5, (v / rows[0]![1]) * 100)}%`, background: colour }} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-[13.5px] text-muted">Nema podataka za ovaj mesec.</p>}
    </Section>
  );
}
