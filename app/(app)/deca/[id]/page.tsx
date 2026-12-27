import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, Mail, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { cashPayment } from "@/app/actions/fees";
import { now } from "@/lib/clock";
import { ATTENDANCE, CHILD_STATUS, RELATION } from "@/lib/categories";
import { debtors, feesWithState, reminderLink } from "@/lib/data";
import { FEE_STATE, netFee } from "@/lib/fees";
import { age, dateLong, dayShort, money, periodLabel } from "@/lib/format";
import { fullName, mn, sum } from "@/lib/utils";
import { Avatar, BackLink, Badge, KV, PageHeader, Section } from "@/components/ui/basics";
import { ActionButton } from "@/components/action-button";
import { ReminderButton } from "@/components/reminder-button";
import { DeleteButton, RecordFormButton } from "@/components/record-form";

export default async function Dete({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ref = now();
  const [c, k, fees, attendance, payments] = await Promise.all([
    db.child.findFirst({ where: { id, deletedAt: null }, include: { group: true, guardians: { where: { deletedAt: null, parent: { deletedAt: null } }, include: { parent: true }, orderBy: { primary: "desc" } } } }),
    db.kindergarten.findFirstOrThrow(),
    feesWithState({ childId: id }, ref),
    db.attendance.findMany({ where: { childId: id }, orderBy: { date: "desc" }, take: 22 }),
    db.transaction.findMany({ where: { childId: id, deletedAt: null, direction: "priliv" }, orderBy: { date: "desc" }, take: 12 }),
  ]);
  if (!c) notFound();
  const debt = debtors(fees)[0];
  const remind = debt ? reminderLink(debt, k) : null;
  const plain = JSON.parse(JSON.stringify(c));
  const days = { prisutan: 0, bolestan: 0, odsutan: 0 } as Record<string, number>;
  for (const a of attendance) days[a.status] = (days[a.status] ?? 0) + 1;

  return (
    <>
      <BackLink href="/deca">Deca</BackLink>
      <PageHeader title={fullName(c)} subtitle={`${c.group?.name ?? "Bez grupe"} · ${age(c.birthDate, ref)}`}>
        <Badge tone={CHILD_STATUS[c.status]?.tone}>{CHILD_STATUS[c.status]?.label}</Badge>
        <RecordFormButton resource="child" record={plain} />
        <DeleteButton resource="child" id={c.id} redirectTo="/deca" size="icon" />
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.25fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Podaci">
            <KV rows={[
              ["Rođen/a", dateLong(c.birthDate)],
              ["Upisan/a", c.status === "lista_cekanja" ? "Na listi čekanja" : dateLong(c.enrolledAt)],
              ["Ispisan/a", c.leftAt ? dateLong(c.leftAt) : null],
              ["Mesečno", `${money(netFee(c))}${c.discountPct ? ` (popust ${c.discountPct}% na ${money(c.feePara)})` : ""}`],
              ["Poziv na broj", <span key="r" className="font-mono text-[13px]">{c.paymentRef}</span>],
              ["Alergije", c.allergies ? <Badge key="a" tone="warn">{c.allergies}</Badge> : "Nema"],
              ["Zdravlje", c.medicalNotes],
              ["Beleške", c.notes],
            ]} />
          </Section>

          <Section title="Roditelji i staratelji" action={<RecordFormButton size="sm" resource="parent" label="Dodaj" defaults={{ childId: c.id, relation: "majka" }} />}>
            {c.guardians.length ? (
              <ul className="flex flex-col gap-4">
                {c.guardians.map((g) => (
                  <li key={g.id} className="flex items-start gap-3">
                    <Avatar name={g.parent.name} colour={c.group?.colour} size={34} />
                    <div className="min-w-0 flex-1 text-[13.5px]">
                      <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{g.parent.name}</span><span className="text-muted">{RELATION[g.relation] ?? g.relation}</span>{g.primary && <Badge tone="accent">Plaća vrtić</Badge>}{!g.canPickUp && <Badge tone="bad">Ne preuzima dete</Badge>}</p>
                      {g.parent.phone && <a href={`tel:${g.parent.phone.replace(/\s/g, "")}`} className="mt-1 flex items-center gap-2 text-muted hover:text-fg"><Phone className="size-3.5" />{g.parent.phone}</a>}
                      {g.parent.email && <a href={`mailto:${g.parent.email}`} className="mt-0.5 flex items-center gap-2 break-all text-muted hover:text-fg"><Mail className="size-3.5 shrink-0" />{g.parent.email}</a>}
                      {g.parent.address && <p className="mt-0.5 text-muted">{g.parent.address}</p>}
                      {g.parent.employer && <p className="mt-0.5 text-faint">Zaposlenje: {g.parent.employer}</p>}
                    </div>
                    <RecordFormButton size="icon-sm" variant="ghost" resource="parent" record={JSON.parse(JSON.stringify(g.parent))} label={`Izmeni: ${g.parent.name}`} />
                    <RecordFormButton size="sm" variant="ghost" icon={false} resource="guardian" record={JSON.parse(JSON.stringify(g))} label="Veza" />
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13.5px] text-muted">Još nema upisanih roditelja.</p>}
          </Section>

          <Section title="Prisustvo u poslednjih mesec dana" action={<Link href="/prisustvo" className="text-[13px] text-muted hover:text-fg">Upiši</Link>}>
            {attendance.length ? (
              <>
                <p className="text-[13.5px]">{mn(days.prisutan!, "dan", "dana", "dana")} u vrtiću, {days.bolestan} bolovanje, {days.odsutan} odsutan/na</p>
                <div className="mt-3 flex flex-wrap gap-1" aria-hidden>
                  {[...attendance].reverse().map((a) => <span key={a.id} title={`${dayShort(a.date)}: ${ATTENDANCE[a.status]?.label}`} className={`size-4 rounded-[5px] ${a.status === "prisutan" ? "bg-good" : a.status === "bolestan" ? "bg-warn" : "bg-line-strong"}`} />)}
                </div>
              </>
            ) : <p className="text-[13.5px] text-muted">Prisustvo još nije upisivano.</p>}
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Zaduženja po mesecima" action={<span className="flex gap-2">{remind && debt ? <ReminderButton href={remind} feeIds={debt.fees.map((f) => f.id)} /> : null}<RecordFormButton size="sm" resource="fee" label="Dodaj" defaults={{ childId: c.id, amountPara: String(netFee(c) / 100) }} /></span>}>
            {debt ? <p className="mb-3 rounded-xl bg-bad-soft px-3 py-2 text-[13.5px] text-bad">Dospeli dug: {money(debt.left)}</p> : fees.length ? <p className="mb-3 rounded-xl bg-good-soft px-3 py-2 text-[13.5px] text-good">Sve dospele obaveze su izmirene.</p> : null}
            {fees.length ? (
              <ul className="divide-y divide-line">
                {fees.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[13.5px]">
                    <span className="min-w-0 flex-1"><span className="block">{periodLabel(f.period)}</span><span className="block text-[12px] text-muted">{f.st.left ? `rok ${dayShort(f.dueAt)}` : f.payments[0] ? `uplaćeno ${dayShort(f.payments[0].date)}` : ""}{f.remindedAt ? ` · opomena ${dayShort(f.remindedAt)}` : ""}</span></span>
                    <span className="tabular text-right">{f.st.left && f.st.paid ? `${money(f.st.paid)} od ${money(f.amountPara)}` : money(f.amountPara)}</span>
                    <Badge tone={FEE_STATE[f.st.key]!.tone}>{FEE_STATE[f.st.key]!.label}</Badge>
                    {f.st.left > 0 && <ActionButton size="sm" action={cashPayment.bind(null, f.id)}><Banknote />Gotovina</ActionButton>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13.5px] text-muted">Još nema zaduženja. Napravite ih na strani „Uplate roditelja“.</p>}
          </Section>

          <Section title="Uplate" action={<span className="text-[13px] text-muted">ukupno {money(sum(payments.map((t) => t.amountPara)))}</span>}>
            {payments.length ? (
              <ul className="divide-y divide-line">
                {payments.map((t) => (
                  <li key={t.id}>
                    <Link href={t.emailId ? `/posta/${t.emailId}` : "/transakcije"} className="flex items-center gap-3 py-2.5 text-[13.5px]">
                      <span className="min-w-0 flex-1"><span className="block truncate">{t.counterparty}</span><span className="block truncate text-[12px] text-muted">{dayShort(t.date)} · {t.description}</span></span>
                      {t.review && <Badge tone="warn">Proverite</Badge>}
                      <span className="tabular shrink-0 text-good">+{money(t.amountPara)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13.5px] text-muted">Još nema uplata za ovo dete.</p>}
          </Section>
        </div>
      </div>
    </>
  );
}
