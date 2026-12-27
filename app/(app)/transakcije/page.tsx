import type { Metadata } from "next";
import { ArrowLeftRight, Download } from "lucide-react";
import { db } from "@/lib/db";
import { now } from "@/lib/clock";
import { catLabel, CATEGORIES, type Category } from "@/lib/categories";
import { periodRange, recentPeriods } from "@/lib/fees";
import { dayShort, money, periodLabel } from "@/lib/format";
import { link, params, type SP } from "@/lib/params";
import { fullName, sum } from "@/lib/utils";
import { Chips, PageHeader, Summary } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { RecordList } from "@/components/record-list";
import { ListSearch } from "@/components/list-search";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Transakcije" };

export default async function Transakcije({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const ref = now();
  const periods = recentPeriods(ref, 4);
  const period = p.p ?? periods[0]!;
  const range = period === "sve" ? {} : { date: { gte: periodRange(period).from, lt: periodRange(period).to } };
  const q = p.q ? { OR: [{ counterparty: { contains: p.q } }, { description: { contains: p.q } }, { reference: { contains: p.q } }] } : {};
  const all = await db.transaction.findMany({ where: { deletedAt: null, ...range, ...q }, include: { child: true }, orderBy: { date: "desc" } });
  const rows = all.filter((t) => (!p.k || t.category === p.k) && (!p.v || t.direction === p.v));
  const paid = rows.filter((t) => t.state === "placeno");
  const inflow = sum(paid.filter((t) => t.direction === "priliv").map((t) => t.amountPara)), outflow = sum(paid.filter((t) => t.direction === "odliv").map((t) => t.amountPara));
  const present = (Object.keys(CATEGORIES) as Category[]).filter((c) => all.some((t) => t.category === c));
  const qs = new URLSearchParams({ p: period, ...(p.k ? { k: p.k } : {}), ...(p.v ? { v: p.v } : {}) }).toString();

  return (
    <>
      <PageHeader title="Sve transakcije" subtitle="Sve što je pročitano iz pošte ili upisano ručno, razvrstano po kategorijama.">
        <ListSearch placeholder="Pretraži transakcije" />
        <Button asChild><a href={`/izvoz?${qs}`}><Download />Izvezi za knjigovođu</a></Button>
        <RecordFormButton resource="transaction" variant="primary" defaults={{ direction: "odliv", state: "placeno", date: ref.toISOString().slice(0, 10) }} />
      </PageHeader>
      <Summary items={[{ label: "Stiglo", value: money(inflow) }, { label: "Plaćeno", value: money(outflow) }, { label: "Razlika", value: <span className={inflow - outflow < 0 ? "text-bad" : undefined}>{money(inflow - outflow)}</span> }, { label: "Transakcija", value: rows.length }]} />
      <Chips items={[...periods.map((x) => ({ label: periodLabel(x, true), href: link("/transakcije", p, { p: x }), active: period === x })), { label: "Sve vreme", href: link("/transakcije", p, { p: "sve" }), active: period === "sve" }]} />
      <Chips className="mb-4" items={[
        { label: "Sve kategorije", href: link("/transakcije", p, { k: undefined, v: undefined }), active: !p.k && !p.v },
        { label: "Samo prilivi", href: link("/transakcije", p, { v: "priliv", k: undefined }), active: p.v === "priliv" },
        { label: "Samo odlivi", href: link("/transakcije", p, { v: "odliv", k: undefined }), active: p.v === "odliv" },
        ...present.map((c) => ({ label: catLabel(c), href: link("/transakcije", p, { k: c, v: undefined }), active: p.k === c, count: all.filter((t) => t.category === c).length })),
      ]} />
      <RecordList
        columns={[{ label: "Ko / kome", w: "1.4fr" }, { label: "Kategorija", w: "170px" }, { label: "Datum", w: "90px" }, { label: "Dete", w: "1fr" }, { label: "Stanje", w: "120px" }, { label: "Iznos", w: "130px", align: "right" }]}
        rows={rows.slice(0, 300).map((t) => ({ id: t.id, cells: [
          { top: t.counterparty, sub: t.description }, catLabel(t.category), dayShort(t.date), t.child ? fullName(t.child) : "",
          t.review ? { badge: "Proverite", tone: "warn" as const } : t.state === "ceka" ? { badge: "Čeka plaćanje", tone: "info" as const } : { badge: t.source === "rucno" ? "Ručno" : "Iz pošte", tone: "muted" as const },
          { money: t.direction === "priliv" ? t.amountPara : -t.amountPara, tone: t.direction === "priliv" ? "good" as const : undefined },
        ] }))}
        edit={{ resource: "transaction", records: JSON.parse(JSON.stringify(rows.slice(0, 300))) }}
        empty={{ icon: <ArrowLeftRight />, title: "Nema transakcija za ovaj izbor", body: "Promenite mesec ili kategoriju, ili proverite poštu." }}
        footer={rows.length > 300 ? <span className="text-muted">Prikazano je prvih 300 od {rows.length}. Suzite izbor mesecom ili kategorijom.</span> : undefined}
      />
    </>
  );
}
