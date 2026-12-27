import { db, hostedDemo } from "@/lib/db";
import { Shell } from "@/components/shell/shell";
import { fullName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [k, children_, parents, staff, groups, review, bills] = await Promise.all([
    db.kindergarten.findFirst(),
    db.child.findMany({ where: { deletedAt: null }, include: { group: true }, orderBy: [{ firstName: "asc" }, { lastName: "asc" }] }),
    db.parent.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.staff.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.group.findMany({ where: { deletedAt: null }, orderBy: { ageFrom: "asc" }, select: { id: true, name: true } }),
    db.email.count({ where: { status: "za_proveru" } }),
    db.transaction.count({ where: { deletedAt: null, state: "ceka" } }),
  ]);
  return (
    <Shell
      kindergarten={{ name: k?.name ?? "Vrtić", ownerName: k?.ownerName ?? "Direktorka" }}
      lookups={{ children: children_.map((c) => ({ id: c.id, name: fullName(c), group: c.group?.name ?? (c.status === "lista_cekanja" ? "Lista čekanja" : "Bez grupe") })), parents, staff, groups }}
      badges={{ "/posta": review, "/racuni": bills }}>
      {hostedDemo ? <p className="mb-4 rounded-xl bg-info-soft px-4 py-2.5 text-[13px] text-info">Ovo je probna verzija sa izmišljenim podacima. Izmene se ne čuvaju trajno.</p> : null}
      {children}
    </Shell>
  );
}
