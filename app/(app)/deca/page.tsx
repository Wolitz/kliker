import type { Metadata } from "next";
import { Baby } from "lucide-react";
import { db } from "@/lib/db";
import { now } from "@/lib/clock";
import { CHILD_STATUS } from "@/lib/categories";
import { debtors, feesWithState } from "@/lib/data";
import { age } from "@/lib/format";
import { norm } from "@/lib/mail/extract";
import { link, params, type SP } from "@/lib/params";
import { fullName } from "@/lib/utils";
import { Chips, PageHeader } from "@/components/ui/basics";
import { RecordList } from "@/components/record-list";
import { ListSearch } from "@/components/list-search";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Deca" };

export default async function Deca({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const ref = now();
  const status = p.s ?? "upisan";
  const [all, groups, fees] = await Promise.all([
    db.child.findMany({ where: { deletedAt: null }, include: { group: true, guardians: { where: { deletedAt: null }, include: { parent: true } } }, orderBy: [{ firstName: "asc" }, { lastName: "asc" }] }),
    db.group.findMany({ where: { deletedAt: null }, orderBy: { ageFrom: "asc" } }),
    feesWithState({}, ref),
  ]);
  const owes = new Map(debtors(fees).map((d) => [d.child.id, d.left]));
  const q = p.q ? norm(p.q) : "";
  const rows = all.filter((c) => c.status === status && (!p.g || c.groupId === p.g) && (!q || norm(`${fullName(c)} ${c.guardians.map((g) => g.parent.name).join(" ")} ${c.paymentRef}`).includes(q)));
  return (
    <>
      <PageHeader title="Deca" subtitle="Sva deca, njihove grupe, roditelji i stanje uplata.">
        <ListSearch placeholder="Pretraži decu i roditelje" />
        <RecordFormButton resource="child" variant="primary" goTo="/deca" defaults={{ status: "upisan", gender: "m", enrolledAt: ref.toISOString().slice(0, 10), discountPct: "0" }} />
      </PageHeader>
      <Chips items={Object.entries(CHILD_STATUS).map(([k, v]) => ({ label: v.label, href: link("/deca", p, { s: k === "upisan" ? undefined : k, g: undefined }), active: status === k, count: all.filter((c) => c.status === k).length }))} />
      {status === "upisan" ? <Chips className="mb-4" items={[{ label: "Sve grupe", href: link("/deca", p, { g: undefined }), active: !p.g }, ...groups.map((g) => ({ label: g.name, href: link("/deca", p, { g: g.id }), active: p.g === g.id, count: all.filter((c) => c.status === "upisan" && c.groupId === g.id).length }))]} /> : <div className="mb-4" />}
      <RecordList
        columns={[{ label: "Dete", w: "1.3fr" }, { label: "Grupa", w: "120px" }, { label: "Uzrast", w: "110px" }, { label: "Roditelji", w: "1.4fr" }, { label: "Napomena", w: "130px" }, { label: "Uplate", w: "150px", align: "right" }]}
        rows={rows.map((c) => ({ id: c.id, href: `/deca/${c.id}`, cells: [
          { avatar: fullName(c), colour: c.group?.colour }, c.group?.name ?? "", age(c.birthDate, ref), c.guardians.map((g) => g.parent.name).join(", "),
          c.allergies ? { badge: `Alergija: ${c.allergies}`, tone: "warn" as const } : c.medicalNotes ? { badge: "Zdravstvena napomena", tone: "info" as const } : "",
          c.status !== "upisan" ? { badge: CHILD_STATUS[c.status]!.label, tone: CHILD_STATUS[c.status]!.tone } : owes.has(c.id) ? { badge: `Duguje ${Math.round(owes.get(c.id)! / 100).toLocaleString("sr-Latn-RS")} din`, tone: "bad" as const } : { badge: "Izmireno", tone: "good" as const },
        ] }))}
        empty={{ icon: <Baby />, title: p.q ? "Nema dece za tu pretragu" : "Nema dece u ovom spisku", body: "Dodajte dete dugmetom „Novo dete“." }}
      />
    </>
  );
}
