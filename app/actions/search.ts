"use server";
import { db } from "@/lib/db";
import { catLabel } from "@/lib/categories";
import { dayShort, money } from "@/lib/format";
import { norm } from "@/lib/mail/extract";
import { fullName } from "@/lib/utils";

export type Hit = { kind: "dete" | "roditelj" | "transakcija" | "poruka"; id: string; title: string; sub: string; href: string };

/** Pretraga dece, roditelja, transakcija i poruka. "petrovic" nalazi i "Petrović". */
export async function searchAction(query: string): Promise<Hit[]> {
  const q = norm(String(query).slice(0, 80));
  if (q.length < 2) return [];
  const raw = String(query).trim();
  const [children, parents, tx, emails] = await Promise.all([
    db.child.findMany({ where: { deletedAt: null }, include: { group: true } }),
    db.parent.findMany({ where: { deletedAt: null }, include: { guardians: { where: { deletedAt: null }, include: { child: true } } } }),
    db.transaction.findMany({ where: { deletedAt: null, OR: [{ counterparty: { contains: raw } }, { description: { contains: raw } }, { reference: { contains: raw } }] }, orderBy: { date: "desc" }, take: 4 }),
    db.email.findMany({ where: { OR: [{ subject: { contains: raw } }, { fromName: { contains: raw } }] }, orderBy: { receivedAt: "desc" }, take: 3 }),
  ]);
  return [
    ...children.filter((c) => norm(`${fullName(c)} ${c.paymentRef}`).includes(q)).slice(0, 5).map((c): Hit => ({ kind: "dete", id: c.id, title: fullName(c), sub: c.group?.name ?? "Bez grupe", href: `/deca/${c.id}` })),
    ...parents.filter((p) => norm(`${p.name} ${p.phone ?? ""} ${p.email ?? ""}`).includes(q)).slice(0, 4).map((p): Hit => ({ kind: "roditelj", id: p.id, title: p.name, sub: p.guardians.map((g) => g.child.firstName).join(", ") || (p.phone ?? ""), href: p.guardians[0] ? `/deca/${p.guardians[0].childId}` : "/roditelji" })),
    ...tx.map((t): Hit => ({ kind: "transakcija", id: t.id, title: `${t.counterparty} · ${money(t.amountPara)}`, sub: `${dayShort(t.date)} · ${catLabel(t.category)}`, href: t.emailId ? `/posta/${t.emailId}` : `/transakcije?q=${encodeURIComponent(t.counterparty)}` })),
    ...emails.map((e): Hit => ({ kind: "poruka", id: e.id, title: e.subject, sub: `${e.fromName} · ${dayShort(e.receivedAt)}`, href: `/posta/${e.id}` })),
  ];
}
