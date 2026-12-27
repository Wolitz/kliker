import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, RefreshCw, SlidersHorizontal, X } from "lucide-react";
import { db } from "@/lib/db";
import { confirmTx, ignoreEmail, reprocess, ruleFromTx } from "@/app/actions/mail";
import { catColour, catLabel, EMAIL_KIND, EMAIL_STATUS } from "@/lib/categories";
import { dateLong, dateTime, money, periodLabel } from "@/lib/format";
import { fullName, parseJson } from "@/lib/utils";
import { BackLink, Badge, KV, PageHeader, Panel, Section } from "@/components/ui/basics";
import { ActionButton } from "@/components/action-button";
import { RecordFormButton } from "@/components/record-form";

export default async function Poruka({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inc = { child: true, staff: true, fee: true } as const;
  const e = await db.email.findUnique({ where: { id }, include: { parent: true, transactions: { where: { deletedAt: null }, include: inc }, payments: { where: { deletedAt: null }, include: inc } } });
  if (!e) notFound();
  const attachments = parseJson<string[]>(e.attachments, []);
  return (
    <>
      <BackLink href="/posta">Pošta</BackLink>
      <PageHeader title={e.subject} subtitle={`${e.fromName}${e.fromAddress ? ` <${e.fromAddress}>` : ""} · ${dateTime(e.receivedAt)}`}>
        <Badge tone={EMAIL_STATUS[e.status]?.tone}>{EMAIL_STATUS[e.status]?.label}</Badge>
      </PageHeader>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Section title="Poruka" className="min-w-0">
          <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words font-sans text-[13.5px] leading-relaxed text-muted">{e.body}</pre>
          {attachments.length > 0 && <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-faint">Prilozi (Kliker ih ne čita): {attachments.join(", ")}</p>}
        </Section>

        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Šta je Kliker pročitao">
            <p className="text-[13.5px]">{EMAIL_KIND[e.kind]}{e.note ? `: ${e.note}` : ""}</p>
            {e.parent && <p className="mt-1 text-[13px] text-muted">Pošiljalac je roditelj: {e.parent.name}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <ActionButton size="sm" action={reprocess.bind(null, e.id)}><RefreshCw />Pročitaj ponovo</ActionButton>
              {e.kind !== "nebitno" && <ActionButton size="sm" variant="ghost" action={ignoreEmail.bind(null, e.id)}><X />Ovo nije transakcija</ActionButton>}
            </div>
          </Section>

          {e.transactions.map((t) => {
            const reasons = parseJson<string[]>(t.reasons, []);
            return (
              <Panel key={t.id} className="p-5 md:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[13px] text-muted"><span className="size-2 rounded-full" style={{ background: catColour(t.category) }} aria-hidden />{catLabel(t.category)}</p>
                    <p className="numeral mt-1.5 text-[30px]">{t.direction === "priliv" ? "+" : "−"}{money(t.amountPara, { para: true })}</p>
                  </div>
                  {t.review ? <Badge tone="warn">Proverite</Badge> : <Badge tone={t.state === "ceka" ? "info" : "good"}>{t.state === "ceka" ? "Čeka plaćanje" : "Upisano"}</Badge>}
                </div>
                <KV className="mt-3" rows={[
                  [t.direction === "priliv" ? "Platilac" : "Kome", t.counterparty],
                  ["Opis", t.description],
                  ["Datum", dateLong(t.date)],
                  ["Dete", t.child ? <Link className="underline underline-offset-2" href={`/deca/${t.child.id}`}>{fullName(t.child)}</Link> : null],
                  ["Zatvara", t.fee ? `Zaduženje za ${periodLabel(t.fee.period)}` : null],
                  ["Zaposleni", t.staff?.name],
                  ["Rok", t.state === "ceka" && t.dueAt ? dateLong(t.dueAt) : null],
                  ["Poziv na broj", t.reference],
                  ["Sigurnost", `${t.confidence}%${reasons.length ? ` · ${reasons.join(" · ")}` : ""}`],
                ]} />
                <div className="mt-4 flex flex-wrap gap-2">
                  {t.review && <ActionButton size="sm" variant="primary" action={confirmTx.bind(null, t.id)}><Check />U redu je</ActionButton>}
                  <RecordFormButton size="sm" resource="transaction" record={JSON.parse(JSON.stringify(t))} label="Ispravi" />
                  {t.direction === "odliv" && <ActionButton size="sm" variant="ghost" action={ruleFromTx.bind(null, t.id)} note="Sledeće poruke ovog pošiljaoca biće razvrstane isto."><SlidersHorizontal />Uvek ovako</ActionButton>}
                </div>
              </Panel>
            );
          })}

          {e.payments.map((t) => (
            <Panel key={t.id} className="p-5 md:p-6">
              <p className="text-[13px] text-muted">Ovom uplatom je zatvoren račun</p>
              <p className="mt-1 text-[15px] font-medium">{t.counterparty} · {money(t.amountPara, { para: true })}</p>
              <p className="mt-1 text-[13px] text-muted">{catLabel(t.category)} · {t.description}</p>
              {t.emailId && <Link href={`/posta/${t.emailId}`} className="mt-3 inline-block text-[13px] underline underline-offset-2">Otvori poruku sa računom</Link>}
            </Panel>
          ))}
        </div>
      </div>
    </>
  );
}
