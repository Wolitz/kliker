import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { cashPayment, generateMonth } from "@/app/actions/fees";
import { now } from "@/lib/clock";
import { debtors, feesWithState, reminderLink, type FeeRow } from "@/lib/data";
import { FEE_STATE, recentPeriods } from "@/lib/fees";
import { dayShort, money, periodLabel } from "@/lib/format";
import { link, params, type SP } from "@/lib/params";
import { fullName, mn, sum } from "@/lib/utils";
import { Badge, Chips, EmptyState, PageHeader, Panel, Summary } from "@/components/ui/basics";
import { ActionButton } from "@/components/action-button";
import { ReminderButton } from "@/components/reminder-button";

export const metadata: Metadata = { title: "Uplate roditelja" };

export default async function Zaduzenja({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const ref = now();
  const periods = recentPeriods(ref, 4);
  const late = p.s === "kasni";
  const period = late ? "sve" : p.p ?? periods[0]!;
  const [k, all, enrolled] = await Promise.all([db.kindergarten.findFirstOrThrow(), feesWithState({}, ref), db.child.count({ where: { deletedAt: null, status: "upisan" } })]);
  const inPeriod = all.filter((f) => period === "sve" || f.period === period);
  const rows = inPeriod.filter((f) => late ? f.st.key === "kasni" : p.s === "neplaceno" ? f.st.left > 0 : p.s === "placeno" ? f.st.left === 0 : true);
  const owing = debtors(all);
  const charged = sum(inPeriod.map((f) => f.amountPara)), paid = sum(inPeriod.map((f) => Math.min(f.st.paid, f.amountPara)));
  const missing = period !== "sve" ? enrolled - inPeriod.filter((f) => f.child.status === "upisan").length : 0;
  const byChild = new Map(owing.map((d) => [d.child.id, d]));

  return (
    <>
      <PageHeader title="Uplate roditelja" subtitle="Ko je platio boravak, a ko nije. Stanje se računa iz uplata koje stignu poštom iz banke.">
        {period !== "sve" && missing > 0 && <ActionButton variant="primary" action={generateMonth.bind(null, period)}><Receipt />Zaduži {periodLabel(period, true)} ({missing})</ActionButton>}
      </PageHeader>
      <Summary items={late
        ? [{ label: "Dospeli dug", value: <span className="text-bad">{money(sum(owing.map((d) => d.left)))}</span> }, { label: "Dece sa dugom", value: owing.length }]
        : [{ label: "Zaduženo", value: money(charged) }, { label: "Naplaćeno", value: money(paid), sub: charged ? `${Math.round((paid / charged) * 100)}%` : undefined }, { label: "Ostalo da stigne", value: <span className={charged - paid ? "text-bad" : undefined}>{money(charged - paid)}</span> }, { label: "Dece", value: inPeriod.length }]} />
      <Chips items={[...periods.map((x) => ({ label: periodLabel(x, true), href: link("/zaduzenja", p, { p: x, s: p.s === "kasni" ? undefined : p.s }), active: period === x })), { label: "Svi dužnici", href: "/zaduzenja?s=kasni", active: late, count: owing.length }]} />
      {!late && <Chips className="mb-4" items={[["", "Svi"], ["neplaceno", "Nije plaćeno"], ["placeno", "Plaćeno"]].map(([v, l]) => ({ label: l!, href: link("/zaduzenja", p, { s: v || undefined }), active: (p.s ?? "") === v, count: inPeriod.filter((f) => v === "neplaceno" ? f.st.left > 0 : v === "placeno" ? f.st.left === 0 : true).length }))} />}
      {late && <div className="mb-4" />}

      {rows.length ? (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map((f) => <Row key={f.id} f={f} showPeriod={period === "sve"} remind={f.st.key === "kasni" ? reminderLink({ ...byChild.get(f.childId)!, child: f.child, payer: f.payer }, k) : null} remindIds={byChild.get(f.childId)?.fees.map((x) => x.id) ?? []} />)}
          </ul>
        </Panel>
      ) : (
        <Panel><EmptyState icon={<Receipt />} title={late ? "Niko ne kasni sa uplatom" : missing > 0 ? `Za ${periodLabel(period)} još nema zaduženja` : "Nema zaduženja za ovaj izbor"} body={late ? "Sva dospela zaduženja su izmirena." : missing > 0 ? `Pritisnite „Zaduži“ da napravite zaduženja za ${mn(missing, "dete", "deteta", "dece")}.` : undefined} /></Panel>
      )}
    </>
  );
}

function Row({ f, showPeriod, remind, remindIds }: { f: FeeRow; showPeriod: boolean; remind: string | null; remindIds: string[] }) {
  const s = FEE_STATE[f.st.key]!;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
      <Link href={`/deca/${f.childId}`} className="min-w-0 flex-1 basis-full sm:basis-48">
        <span className="block truncate text-[13.5px]">{fullName(f.child)}{showPeriod ? <span className="text-muted"> · {periodLabel(f.period, true)}</span> : null}</span>
        <span className="block truncate text-[12px] text-muted">{f.child.group?.name ?? "Bez grupe"} · {f.payer ? `${f.payer.name}${f.payer.phone ? `, ${f.payer.phone}` : ""}` : "bez upisanog roditelja"}</span>
      </Link>
      <span className="flex-1 text-[13.5px] sm:w-40 sm:flex-none sm:text-right">
        <span className="tabular block">{f.st.left && f.st.paid ? `${money(f.st.paid)} od ${money(f.amountPara)}` : money(f.amountPara)}</span>
        <span className="block text-[12px] text-muted">{f.st.left ? `rok ${dayShort(f.dueAt)}${f.remindedAt ? ` · opomena ${dayShort(f.remindedAt)}` : ""}` : f.payments[0] ? `uplaćeno ${dayShort(f.payments[0].date)}` : ""}</span>
      </span>
      <span className="sm:w-[104px]"><Badge tone={s.tone}>{s.label}</Badge></span>
      <span className="flex w-full flex-wrap gap-2 empty:hidden sm:w-[232px] sm:justify-end">
        {f.st.left > 0 && remind && <ReminderButton href={remind} feeIds={remindIds} />}
        {f.st.left > 0 && <ActionButton size="sm" action={cashPayment.bind(null, f.id)} note="Upisano kao uplata u gotovini."><Banknote />Plaćeno gotovinom</ActionButton>}
      </span>
    </li>
  );
}
