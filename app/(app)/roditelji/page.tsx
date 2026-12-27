import type { Metadata } from "next";
import { Users } from "lucide-react";
import { db } from "@/lib/db";
import { now } from "@/lib/clock";
import { debtors, feesWithState } from "@/lib/data";
import { norm } from "@/lib/mail/extract";
import { params, type SP } from "@/lib/params";
import { PageHeader } from "@/components/ui/basics";
import { RecordList } from "@/components/record-list";
import { ListSearch } from "@/components/list-search";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Roditelji" };

export default async function Roditelji({ searchParams }: { searchParams: SP }) {
  const p = await params(searchParams);
  const [parents, fees] = await Promise.all([
    db.parent.findMany({ where: { deletedAt: null }, include: { guardians: { where: { deletedAt: null, child: { deletedAt: null } }, include: { child: true } } }, orderBy: { name: "asc" } }),
    feesWithState({}, now()),
  ]);
  const owes = new Map(debtors(fees).map((d) => [d.child.id, d.left]));
  const q = p.q ? norm(p.q) : "";
  const rows = parents.filter((x) => !q || norm(`${x.name} ${x.phone ?? ""} ${x.email ?? ""} ${x.guardians.map((g) => g.child.firstName).join(" ")}`).includes(q));
  return (
    <>
      <PageHeader title="Roditelji" subtitle="Kontakt podaci svih roditelja i staratelja. Dodirnite red da izmenite podatke.">
        <ListSearch placeholder="Pretraži roditelje" />
        <RecordFormButton resource="parent" variant="primary" defaults={{ relation: "majka" }} />
      </PageHeader>
      <RecordList
        columns={[{ label: "Roditelj", w: "1.2fr" }, { label: "Deca", w: "1fr" }, { label: "Telefon", w: "140px" }, { label: "E-pošta", w: "1.3fr" }, { label: "Uplate", w: "130px", align: "right" }]}
        rows={rows.map((x) => {
          const debt = x.guardians.reduce((a, g) => a + (owes.get(g.childId) ?? 0), 0);
          return { id: x.id, cells: [{ top: x.name, sub: x.employer ?? undefined }, x.guardians.map((g) => g.child.firstName).join(", "), x.phone, x.email, !x.guardians.length ? "" : debt ? { money: debt, tone: "bad" as const } : { badge: "Izmireno", tone: "good" as const }] };
        })}
        edit={{ resource: "parent", records: JSON.parse(JSON.stringify(rows)) }}
        empty={{ icon: <Users />, title: "Nema roditelja za tu pretragu" }}
      />
    </>
  );
}
