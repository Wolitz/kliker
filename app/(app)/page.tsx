import Link from "next/link";
import { differenceInCalendarDays } from "date-fns";
import { Cake, CalendarCheck, FileClock, Mail, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { now, dayRange, monthRange } from "@/lib/clock";
import { catColour, catLabel } from "@/lib/categories";
import { debtors, feesWithState, reminderLink } from "@/lib/data";
import { due } from "@/lib/due";
import { cap, dateWords, dayShort, money, periodLabel, periodOf } from "@/lib/format";
import { fullName, mn, sum } from "@/lib/utils";
import { Badge, Panel, Section, Stat } from "@/components/ui/basics";
import { CountUp } from "@/components/motion";
import { ReminderButton } from "@/components/reminder-button";

export default async function Home() {
  const ref = now();
  const period = periodOf(ref);
  const month = monthRange(ref), today = dayRange(ref);
  const [k, fees, tx, bills, review, enrolled, attendance, recent] = await Promise.all([
    db.kindergarten.findFirstOrThrow(),
    feesWithState({}, ref),
    db.transaction.findMany({ where: { deletedAt: null, state: "placeno", date: { gte: month.from, lt: month.to } } }),
    db.transaction.findMany({ where: { deletedAt: null, state: "ceka" }, orderBy: { dueAt: "asc" } }),
    db.email.findMany({ where: { status: "za_proveru" }, orderBy: { receivedAt: "desc" }, take: 4 }),
    db.child.findMany({ where: { deletedAt: null, status: "upisan" }, select: { id: true, firstName: true, lastName: true, birthDate: true, allergies: true } }),
    db.attendance.findMany({ where: { date: { gte: today.from, lt: today.to } } }),
    db.transaction.findMany({ where: { deletedAt: null }, orderBy: { date: "desc" }, take: 7 }),
  ]);
  const reviewCount = await db.email.count({ where: { status: "za_proveru" } });

  const thisMonth = fees.filter((f) => f.period === period);
  const charged = sum(thisMonth.map((f) => f.amountPara)), collected = sum(thisMonth.map((f) => Math.min(f.st.paid, f.amountPara)));
  const owing = debtors(fees);
  const owed = sum(owing.map((d) => d.left));
  const inflow = sum(tx.filter((t) => t.direction === "priliv").map((t) => t.amountPara));
  const out = tx.filter((t) => t.direction === "odliv");
  const outflow = sum(out.map((t) => t.amountPara));
  const cats = Object.entries(out.reduce<Record<string, number>>((a, t) => ({ ...a, [t.category]: (a[t.category] ?? 0) + t.amountPara }), {})).sort((a, b) => b[1] - a[1]);
  const billsTotal = sum(bills.map((b) => b.amountPara));
  const present = attendance.filter((a) => a.status === "prisutan").length;
  const unmarked = enrolled.length - attendance.length;
  const weekend = [0, 6].includes(ref.getDay());
  const birthdays = enrolled.map((c) => {
    let next = new Date(ref.getFullYear(), c.birthDate.getMonth(), c.birthDate.getDate());
    if (differenceInCalendarDays(next, ref) < 0) next = new Date(ref.getFullYear() + 1, c.birthDate.getMonth(), c.birthDate.getDate());
    return { c, next, inDays: differenceInCalendarDays(next, ref), turns: next.getFullYear() - c.birthDate.getFullYear() };
  }).filter((b) => b.inDays <= 14).sort((a, b) => a.inDays - b.inDays);
  const h = ref.getHours();
  const pct = charged ? Math.round((collected / charged) * 100) : 0;

  return (
    <>
      <header className="mb-6">
        <p className="label-quiet">{cap(dateWords(ref))}</p>
        <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.025em]">{h < 11 ? "Dobro jutro" : h < 18 ? "Dobar dan" : "Dobro veče"}, {k.ownerFirstName}</h1>
      </header>

      <Panel className="grid grid-cols-1 gap-x-8 gap-y-6 p-5 min-[420px]:grid-cols-2 md:p-7 lg:grid-cols-4">
        <div>
          <Stat label={`Naplaćeno za ${periodLabel(period)}`} value={<CountUp value={collected} as="money" />} sub={`od ${money(charged)} zaduženih (${pct}%)`} />
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`Naplaćeno ${pct}%`}><div className="h-full rounded-full bg-good" style={{ width: `${pct}%` }} /></div>
        </div>
        <Stat label="Roditelji duguju" value={<span className={owed ? "text-bad" : undefined}><CountUp value={owed} as="money" /></span>} sub={owing.length ? <Link className="underline-offset-2 hover:underline" href="/zaduzenja?s=kasni">{mn(owing.length, "dete", "deteta", "dece")} sa dospelim dugom</Link> : "Niko ne kasni sa uplatom"} />
        <Stat label="Računi za plaćanje" value={<CountUp value={billsTotal} as="money" />} sub={bills[0]?.dueAt ? <Link className="underline-offset-2 hover:underline" href="/racuni">{mn(bills.length, "račun", "računa", "računa")}, prvi rok {dayShort(bills[0].dueAt)}</Link> : "Sve je plaćeno"} />
        <Stat label="Ovog meseca" value={<span className={inflow - outflow < 0 ? "text-bad" : undefined}><CountUp value={inflow - outflow} as="money" /></span>} sub={`stiglo ${money(inflow)}, plaćeno ${money(outflow)}`} />
      </Panel>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Traži Vašu pažnju">
            <ul className="-mx-2 flex flex-col">
              {reviewCount > 0 && (
                <Todo href="/posta?s=za_proveru" icon={<Mail />} tone="warn" title={`${mn(reviewCount, "poruka čeka", "poruke čekaju", "poruka čeka")} Vašu proveru`} sub={review.map((e) => e.fromName).join(", ")} />
              )}
              {bills.filter((b) => b.dueAt && differenceInCalendarDays(b.dueAt, ref) <= 5).map((b) => (
                <Todo key={b.id} href="/racuni" icon={<FileClock />} tone={due(b.dueAt!, ref).tone === "bad" ? "bad" : "warn"} title={`${b.counterparty}: ${money(b.amountPara)}`} sub={`${catLabel(b.category)} · ${due(b.dueAt!, ref).label.toLowerCase()}`} />
              ))}
              {!weekend && unmarked > 0 && <Todo href="/prisustvo" icon={<CalendarCheck />} tone="info" title="Današnje prisustvo nije upisano" sub={`Ostalo je ${mn(unmarked, "dete", "deteta", "dece")}`} />}
              {owing.length > 0 && <Todo href="/zaduzenja?s=kasni" icon={<Wallet />} tone="bad" title={`${mn(owing.length, "dete ima", "deteta imaju", "dece ima")} dospeo dug`} sub={`Ukupno ${money(owed)}`} />}
              {!reviewCount && !owing.length && !bills.length && <li className="px-2 py-3 text-[13.5px] text-muted">Sve je pod kontrolom. Nema ničega što čeka.</li>}
            </ul>
          </Section>

          <Section title="Ko duguje" action={<Link href="/zaduzenja?s=kasni" className="text-[13px] text-muted hover:text-fg">Svi dužnici</Link>}>
            {owing.length ? (
              <ul className="divide-y divide-line">
                {owing.slice(0, 6).map((d) => {
                  const href = reminderLink(d, k);
                  return (
                    <li key={d.child.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                      <Link href={`/deca/${d.child.id}`} className="min-w-0 flex-1 basis-44">
                        <span className="block truncate text-[13.5px]">{fullName(d.child)}</span>
                        <span className="block truncate text-[12px] text-muted">{d.fees.map((f) => periodLabel(f.period, true)).reverse().join(", ")} · {d.payer?.name ?? "bez roditelja"}{d.payer?.phone ? ` · ${d.payer.phone}` : ""}</span>
                      </Link>
                      <span className="tabular shrink-0 text-[13.5px] text-bad">{money(d.left)}</span>
                      {href ? <ReminderButton href={href} feeIds={d.fees.map((f) => f.id)} /> : <Badge tone="muted">Nema e-poštu</Badge>}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-[13.5px] text-muted">Svi roditelji su izmirili dospele obaveze.</p>}
          </Section>

          <Section title="Poslednje pročitano iz pošte" action={<Link href="/transakcije" className="text-[13px] text-muted hover:text-fg">Sve transakcije</Link>}>
            <ul className="divide-y divide-line">
              {recent.map((t) => (
                <li key={t.id}>
                  <Link href={t.emailId ? `/posta/${t.emailId}` : "/transakcije"} className="flex items-center gap-3 py-2.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: catColour(t.category) }} aria-hidden />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px]">{t.counterparty}</span><span className="block truncate text-[12px] text-muted">{catLabel(t.category)} · {dayShort(t.date)}{t.state === "ceka" ? " · čeka plaćanje" : ""}</span></span>
                    <span className={`tabular shrink-0 text-[13.5px] ${t.direction === "priliv" ? "text-good" : ""}`}>{t.direction === "priliv" ? "+" : "−"}{money(t.amountPara)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Section title={`Na šta je otišao novac u ${periodLabel(period, true)}`} action={<Link href="/izvestaji" className="text-[13px] text-muted hover:text-fg">Izveštaji</Link>}>
            {cats.length ? (
              <ul className="flex flex-col gap-3">
                {cats.map(([c, v]) => (
                  <li key={c}>
                    <Link href={`/transakcije?p=${period}&k=${c}`} className="group block">
                      <span className="flex justify-between text-[13px]"><span className="group-hover:underline">{catLabel(c)}</span><span className="tabular text-muted">{money(v)}</span></span>
                      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, (v / cats[0]![1]) * 100)}%`, background: catColour(c) }} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13.5px] text-muted">Ovog meseca još nema plaćenih troškova.</p>}
          </Section>

          <Section title="Prisustvo danas" action={<Link href="/prisustvo" className="text-[13px] text-muted hover:text-fg">Upiši</Link>}>
            {weekend ? <p className="text-[13.5px] text-muted">Vikend je, vrtić ne radi.</p> : (
              <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
                <div><p className="numeral text-[34px]">{present}</p><p className="text-[12.5px] text-muted">prisutno od {enrolled.length}</p></div>
                <div><p className="numeral text-[34px]">{present}</p><p className="text-[12.5px] text-muted">{mn(present, "obrok", "obroka", "obroka").replace(/^\d+ /, "")} za kuhinju</p></div>
                {unmarked > 0 && <div><p className="numeral text-[34px] text-faint">{unmarked}</p><p className="text-[12.5px] text-muted">nije upisano</p></div>}
              </div>
            )}
          </Section>

          <Section title="Rođendani u naredne dve nedelje">
            {birthdays.length ? (
              <ul className="flex flex-col gap-2.5">
                {birthdays.map(({ c, next, inDays, turns }) => (
                  <li key={c.id} className="flex items-center gap-3 text-[13.5px]">
                    <Cake className="size-4 shrink-0 text-accent" />
                    <Link href={`/deca/${c.id}`} className="min-w-0 flex-1 truncate hover:underline">{fullName(c)}</Link>
                    <span className="shrink-0 text-muted">{inDays === 0 ? "danas" : inDays === 1 ? "sutra" : dayShort(next)} · puni {turns}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13.5px] text-muted">Nema rođendana u naredne dve nedelje.</p>}
          </Section>
        </div>
      </div>
    </>
  );
}

const toneCls = { warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", info: "bg-info-soft text-info" };
function Todo({ href, icon, tone, title, sub }: { href: string; icon: React.ReactNode; tone: keyof typeof toneCls; title: string; sub?: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-sunken">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-[10px] [&_svg]:size-4 ${toneCls[tone]}`}>{icon}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px]">{title}</span>{sub ? <span className="block truncate text-[12px] text-muted">{sub}</span> : null}</span>
      </Link>
    </li>
  );
}
