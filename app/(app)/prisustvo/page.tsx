import type { Metadata } from "next";
import Link from "next/link";
import { addDays, format, isWeekend } from "date-fns";
import { CheckCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { markAllPresent } from "@/app/actions/fees";
import { now } from "@/lib/clock";
import { cap, dateWords } from "@/lib/format";
import { params, type SP } from "@/lib/params";
import { fullName } from "@/lib/utils";
import { PageHeader, Panel, Summary } from "@/components/ui/basics";
import { ActionButton } from "@/components/action-button";
import { AttendanceRow } from "@/components/attendance-row";

export const metadata: Metadata = { title: "Prisustvo" };

export default async function Prisustvo({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const today = format(now(), "yyyy-MM-dd");
  const day = /^\d{4}-\d{2}-\d{2}$/.test(p.d ?? "") ? p.d! : today;
  const date = new Date(`${day}T12:00:00`);
  const step = (n: number) => { let d = addDays(date, n); while (isWeekend(d)) d = addDays(d, n); return format(d, "yyyy-MM-dd"); };
  const [groups, marks] = await Promise.all([
    db.group.findMany({ where: { deletedAt: null }, orderBy: { ageFrom: "asc" }, include: { children: { where: { deletedAt: null, status: "upisan" }, orderBy: [{ firstName: "asc" }, { lastName: "asc" }] } } }),
    db.attendance.findMany({ where: { date } }),
  ]);
  const by = new Map(marks.map((m) => [m.childId, m.status]));
  const all = groups.flatMap((g) => g.children);
  const present = all.filter((c) => by.get(c.id) === "prisutan");
  const allergic = present.filter((c) => c.allergies);
  const nav = "glass flex size-9 items-center justify-center rounded-[12px] text-muted hover:text-fg";

  return (
    <>
      <PageHeader title="Prisustvo" subtitle={`${cap(dateWords(date))}${day === today ? " · danas" : ""}`}>
        <Link href={`/prisustvo?d=${step(-1)}`} aria-label="Prethodni radni dan" className={nav}><ChevronLeft className="size-4" /></Link>
        {day !== today && <Link href="/prisustvo" className="glass flex h-9 items-center rounded-[12px] px-3.5 text-[13.5px]">Danas</Link>}
        {day < today && <Link href={`/prisustvo?d=${step(1)}`} aria-label="Sledeći radni dan" className={nav}><ChevronRight className="size-4" /></Link>}
      </PageHeader>
      <Summary items={[
        { label: "Prisutno", value: `${present.length} od ${all.length}` },
        { label: "Obroka za kuhinju", value: present.length, sub: allergic.length ? `Pazite: ${allergic.map((c) => `${c.firstName} (${c.allergies!.toLowerCase()})`).join(", ")}` : "Bez alergija među prisutnima" },
        { label: "Bolesno", value: all.filter((c) => by.get(c.id) === "bolestan").length },
        { label: "Nije upisano", value: all.filter((c) => !by.has(c.id)).length },
      ]} />
      {isWeekend(date) && <p className="mb-4 rounded-xl bg-info-soft px-4 py-2.5 text-[13.5px] text-info">Ovo je vikend. Prisustvo se obično ne upisuje.</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {groups.map((g) => (
          <Panel key={g.id} className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-6">
              <h2 className="flex items-center gap-2.5 text-[15px] font-medium"><span className="size-2.5 rounded-full" style={{ background: g.colour }} aria-hidden />{g.name}<span className="font-normal text-muted">{g.children.filter((c) => by.get(c.id) === "prisutan").length} / {g.children.length}</span></h2>
              {g.children.some((c) => !by.has(c.id)) && <ActionButton size="sm" action={markAllPresent.bind(null, g.children.map((c) => c.id), day)}><CheckCheck />Svi su tu</ActionButton>}
            </div>
            <ul className="divide-y divide-line">
              {g.children.map((c) => <AttendanceRow key={c.id + day} childId={c.id} name={fullName(c)} day={day} status={by.get(c.id) ?? null} allergies={c.allergies} />)}
              {!g.children.length && <li className="px-6 py-4 text-[13.5px] text-muted">U ovoj grupi nema upisane dece.</li>}
            </ul>
          </Panel>
        ))}
      </div>
    </>
  );
}
