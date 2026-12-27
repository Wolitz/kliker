import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { db } from "@/lib/db";
import { EMAIL_STATUS } from "@/lib/categories";
import { dateTime, money } from "@/lib/format";
import { mailSourceInfo } from "@/lib/mail/sources";
import { link, params, type SP } from "@/lib/params";
import { sum } from "@/lib/utils";
import { Chips, PageHeader } from "@/components/ui/basics";
import { RecordList } from "@/components/record-list";
import { ListSearch } from "@/components/list-search";
import { AddMailButton } from "@/components/add-mail-button";

export const metadata: Metadata = { title: "Pošta" };
const FILTERS: [string, string, object][] = [["sve", "Sve", {}], ["za_proveru", "Za proveru", { status: "za_proveru" }], ["transakcija", "Transakcije", { kind: "transakcija" }], ["poruka", "Poruke roditelja", { kind: "poruka" }], ["nebitno", "Nebitno", { kind: "nebitno" }]];

export default async function Posta({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const s = p.s ?? "sve", q = p.q;
  const search = q ? { OR: [{ subject: { contains: q } }, { fromName: { contains: q } }, { body: { contains: q } }] } : {};
  const [emails, counts, k] = await Promise.all([
    db.email.findMany({ where: { ...(FILTERS.find((f) => f[0] === s)?.[2] ?? {}), ...search }, include: { transactions: { where: { deletedAt: null } }, payments: { where: { deletedAt: null } } }, orderBy: { receivedAt: "desc" }, take: 120 }),
    Promise.all(FILTERS.map((f) => db.email.count({ where: f[2] }))),
    db.kindergarten.findFirst(),
  ]);
  const src = mailSourceInfo();
  return (
    <>
      <PageHeader title="Pošta" subtitle={`${src.kind === "imap" ? `Povezano sa ${src.user}` : "Probno sanduče (demo)"}${k?.lastMailCheckAt ? ` · poslednja provera ${dateTime(k.lastMailCheckAt)}` : ""}`}>
        <ListSearch placeholder="Pretraži poruke" />
        <AddMailButton />
      </PageHeader>
      <Chips className="mb-4" items={FILTERS.map((f, i) => ({ label: f[1], href: link("/posta", p, { s: f[0] === "sve" ? undefined : f[0] }), active: s === f[0], count: counts[i] }))} />
      <RecordList
        columns={[{ label: "Od koga", w: "1.3fr" }, { label: "Šta je pročitano", w: "1.6fr" }, { label: "Stiglo", w: "110px" }, { label: "Iznos", w: "120px", align: "right" }, { label: "Stanje", w: "110px", align: "right" }]}
        rows={emails.map((e) => {
          const tx = e.transactions.length ? e.transactions : e.payments;
          return { id: e.id, href: `/posta/${e.id}`, cells: [{ top: e.fromName, sub: e.subject }, e.note ?? "", dateTime(e.receivedAt), tx.length ? { money: sum(tx.map((t) => t.amountPara)), tone: tx[0]!.direction === "priliv" ? "good" as const : undefined } : null, { badge: EMAIL_STATUS[e.status]?.label ?? e.status, tone: EMAIL_STATUS[e.status]?.tone }] };
        })}
        empty={{ icon: <Mail />, title: q ? "Nema poruka za tu pretragu" : "Nema poruka", body: "Pritisnite „Proveri poštu“ gore desno da preuzmete nove poruke." }}
        footer={emails.length === 120 ? <span className="text-muted">Prikazano je 120 najnovijih poruka. Za starije koristite pretragu.</span> : <span className="text-muted">Ukupno iznosa u prikazanim porukama: {money(sum(emails.flatMap((e) => e.transactions.map((t) => t.amountPara))))}</span>}
      />
    </>
  );
}
