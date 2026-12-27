import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { ROLE } from "@/lib/categories";
import { PageHeader, Panel } from "@/components/ui/basics";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Grupe" };

export default async function Grupe() {
  const [groups, waiting] = await Promise.all([
    db.group.findMany({ where: { deletedAt: null }, orderBy: { ageFrom: "asc" }, include: { children: { where: { deletedAt: null, status: "upisan" }, orderBy: { firstName: "asc" } }, staff: { where: { deletedAt: null, active: true } } } }),
    db.child.count({ where: { deletedAt: null, status: "lista_cekanja" } }),
  ]);
  const places = groups.reduce((a, g) => a + g.capacity, 0), taken = groups.reduce((a, g) => a + g.children.length, 0);
  return (
    <>
      <PageHeader title="Grupe" subtitle={`Popunjeno ${taken} od ${places} mesta · ${places - taken} slobodno · ${waiting} na listi čekanja`}>
        <RecordFormButton resource="group" variant="primary" />
      </PageHeader>
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((g) => {
          const pct = Math.min(100, Math.round((g.children.length / g.capacity) * 100));
          return (
            <Panel key={g.id} className="p-5 md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2.5 text-[17px] font-medium"><span className="size-3 rounded-full" style={{ background: g.colour }} aria-hidden />{g.name}</h2>
                  <p className="mt-1 text-[13px] text-muted">{g.ageFrom}–{g.ageTo} godina{g.room ? ` · ${g.room}` : ""}</p>
                </div>
                <RecordFormButton size="sm" variant="ghost" resource="group" record={JSON.parse(JSON.stringify({ ...g, children: undefined, staff: undefined }))} />
              </div>
              <div className="mt-4 flex items-baseline justify-between text-[13px]"><span><span className="numeral text-[26px]">{g.children.length}</span><span className="text-muted"> od {g.capacity} mesta</span></span><span className={g.capacity - g.children.length <= 0 ? "text-bad" : "text-muted"}>{g.capacity - g.children.length > 0 ? `${g.capacity - g.children.length} slobodno` : "Popunjeno"}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: g.colour }} /></div>
              <p className="mt-4 text-[13px] text-muted">{g.staff.length ? g.staff.map((s) => `${s.name} (${(ROLE[s.role] ?? s.role).toLowerCase()})`).join(", ") : "Nema dodeljenog vaspitača"}</p>
              <p className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[13px]">
                {g.children.map((c) => <Link key={c.id} href={`/deca/${c.id}`} className="rounded-full bg-sunken px-2.5 py-0.5 hover:bg-hover">{c.firstName} {c.lastName[0]}.{c.allergies ? " ⚠" : ""}</Link>)}
              </p>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
