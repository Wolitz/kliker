import type { Metadata } from "next";
import Link from "next/link";
import { Check, FileClock } from "lucide-react";
import { db } from "@/lib/db";
import { markBillPaid } from "@/app/actions/fees";
import { now } from "@/lib/clock";
import { catColour, catLabel } from "@/lib/categories";
import { due } from "@/lib/due";
import { dayShort, money } from "@/lib/format";
import { sum } from "@/lib/utils";
import { Badge, EmptyState, PageHeader, Panel, Section, Summary } from "@/components/ui/basics";
import { ActionButton } from "@/components/action-button";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Računi za plaćanje" };

export default async function Racuni() {
  const ref = now();
  const [bills, paid] = await Promise.all([
    db.transaction.findMany({ where: { deletedAt: null, state: "ceka" }, orderBy: { dueAt: "asc" } }),
    db.transaction.findMany({ where: { deletedAt: null, state: "placeno", direction: "odliv", emailId: { not: null }, paidEmailId: { not: null } }, orderBy: { paidAt: "desc" }, take: 8 }),
  ]);
  const overdue = bills.filter((b) => b.dueAt && b.dueAt < ref);
  return (
    <>
      <PageHeader title="Računi za plaćanje" subtitle="Fakture dobavljača i obračuni zarada koji su stigli poštom, a banka još nije javila da su plaćeni.">
        <RecordFormButton resource="transaction" label="Dodaj račun" defaults={{ direction: "odliv", state: "ceka", date: ref.toISOString().slice(0, 10) }} />
      </PageHeader>
      <Summary items={[{ label: "Ukupno za plaćanje", value: money(sum(bills.map((b) => b.amountPara))) }, { label: "Računa", value: bills.length }, { label: "Rok je prošao", value: <span className={overdue.length ? "text-bad" : undefined}>{overdue.length}</span> }]} />
      {bills.length ? (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-line">
            {bills.map((b) => {
              const d = b.dueAt ? due(b.dueAt, ref) : null;
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: catColour(b.category) }} aria-hidden />
                  <span className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-48">
                    <span className="block truncate text-[13.5px]">{b.counterparty}</span>
                    <span className="block truncate text-[12px] text-muted">{catLabel(b.category)} · {b.description}</span>
                  </span>
                  <span className="tabular flex-1 pl-6 text-[13.5px] sm:w-32 sm:flex-none sm:pl-0 sm:text-right">{money(b.amountPara)}</span>
                  <span className="sm:w-32">{d ? <Badge tone={d.tone}>{d.label}</Badge> : <Badge tone="muted">Bez roka</Badge>}</span>
                  <span className="flex w-full gap-2 pl-6 sm:w-auto sm:pl-0">
                    {b.emailId && <Link href={`/posta/${b.emailId}`} className="inline-flex h-8 items-center rounded-[10px] px-3 text-[13px] text-muted hover:bg-sunken hover:text-fg">Poruka</Link>}
                    <ActionButton size="sm" action={markBillPaid.bind(null, b.id)}><Check />Plaćeno</ActionButton>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      ) : <Panel><EmptyState icon={<FileClock />} title="Nema računa koji čekaju" body="Kad poštom stigne faktura, pojaviće se ovde dok banka ne javi da je plaćena." /></Panel>}

      <Section title="Nedavno zatvoreni računi" className="mt-4">
        <p className="mb-2 text-[13px] text-muted">Kad banka pošalje obaveštenje o odlivu sa istim iznosom, Kliker sam zatvori račun.</p>
        <ul className="divide-y divide-line">
          {paid.map((b) => (
            <li key={b.id} className="flex items-center gap-3 py-2.5 text-[13.5px]">
              <span className="min-w-0 flex-1 truncate">{b.counterparty} <span className="text-muted">· {catLabel(b.category)}</span></span>
              <span className="shrink-0 text-muted">plaćeno {b.paidAt ? dayShort(b.paidAt) : ""}</span>
              <span className="tabular w-28 shrink-0 text-right">{money(b.amountPara)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
