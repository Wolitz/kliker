import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { now, monthRange } from "@/lib/clock";
import { ROLE } from "@/lib/categories";
import { dayShort, money } from "@/lib/format";
import { sum } from "@/lib/utils";
import { PageHeader, Summary } from "@/components/ui/basics";
import { RecordList } from "@/components/record-list";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Zaposleni" };

export default async function Zaposleni() {
  const ref = now(), m = monthRange(ref);
  const staff = await db.staff.findMany({ where: { deletedAt: null }, include: { group: true, transactions: { where: { deletedAt: null, category: "plate", date: { gte: m.from, lt: m.to } }, orderBy: { date: "desc" }, take: 1 } }, orderBy: [{ active: "desc" }, { name: "asc" }] });
  const active = staff.filter((s) => s.active);
  const net = sum(active.map((s) => s.salaryPara));
  return (
    <>
      <PageHeader title="Zaposleni" subtitle="Ko radi u vrtiću, u kojoj grupi i da li je plata za ovaj mesec isplaćena.">
        <RecordFormButton resource="staff" variant="primary" defaults={{ role: "vaspitac", startedAt: ref.toISOString().slice(0, 10) }} />
      </PageHeader>
      <Summary items={[{ label: "Zaposlenih", value: active.length }, { label: "Neto zarade mesečno", value: money(net) }, { label: "Isplaćeno ovog meseca", value: `${active.filter((s) => s.transactions[0]?.state === "placeno").length} od ${active.length}` }]} />
      <RecordList
        columns={[{ label: "Ime", w: "1.3fr" }, { label: "Radno mesto", w: "1fr" }, { label: "Grupa", w: "120px" }, { label: "Telefon", w: "140px" }, { label: "Neto zarada", w: "120px", align: "right" }, { label: "Plata ovog meseca", w: "170px", align: "right" }]}
        rows={staff.map((s) => {
          const t = s.transactions[0];
          return { id: s.id, cells: [{ avatar: s.name, colour: s.colour }, ROLE[s.role] ?? s.role, s.group?.name ?? "", s.phone, { money: s.salaryPara },
            !s.active ? { badge: "Ne radi više", tone: "muted" as const } : t?.state === "placeno" ? { badge: `Isplaćena ${dayShort(t.paidAt ?? t.date)}`, tone: "good" as const } : t ? { badge: "Obračunata, čeka isplatu", tone: "info" as const } : { badge: "Nema obračuna", tone: "muted" as const }] };
        })}
        edit={{ resource: "staff", records: JSON.parse(JSON.stringify(staff.map((s) => ({ ...s, transactions: undefined, group: undefined })))) }}
        empty={{ icon: <UserRound />, title: "Još nema zaposlenih" }}
      />
    </>
  );
}
