import { db } from "@/lib/db";
import type { UndoStep } from "@/lib/activity";
import { feeState, netFee, paymentsWhere } from "@/lib/fees";
import { extract, norm } from "./extract";
import type { Ctx, Draft, RawEmail } from "./types";

export async function loadCtx(): Promise<Ctx> {
  const [children, parents, staff, rules] = await Promise.all([
    db.child.findMany({ where: { deletedAt: null }, include: { guardians: { where: { deletedAt: null }, include: { parent: true } } } }),
    db.parent.findMany({ where: { deletedAt: null }, select: { id: true, name: true, email: true } }),
    db.staff.findMany({ where: { deletedAt: null }, select: { id: true, name: true } }),
    db.rule.findMany({ where: { deletedAt: null } }),
  ]);
  return {
    children: children.map((c) => ({ id: c.id, firstName: c.firstName, lastName: c.lastName, paymentRef: c.paymentRef, netFee: netFee(c), parents: c.guardians.map((g) => ({ id: g.parent.id, name: g.parent.name })) })),
    parents, staff, rules,
  };
}

/** Zaduženje koje ova uplata zatvara: za navedeni mesec ako postoji, inače najstarije neplaćeno. */
async function feeFor(childId: string, period: string | undefined, ref: Date) {
  const fees = await db.fee.findMany({ where: { childId, deletedAt: null }, include: { payments: paymentsWhere }, orderBy: { period: "asc" } });
  const open = fees.filter((f) => feeState(f, ref).left > 0);
  return (period && open.find((f) => f.period === period)) || open[0] || (period ? fees.find((f) => f.period === period) : undefined);
}

/** Plaćanje iz izvoda zatvara račun koji je ranije stigao poštom, umesto da napravi duplikat. */
async function matchingBill(d: Draft) {
  const open = await db.transaction.findMany({ where: { deletedAt: null, state: "ceka", direction: "odliv", amountPara: d.amountPara }, orderBy: { date: "asc" } });
  const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  const mine = words(d.counterparty);
  return open.find((t) => (d.staffId ? t.staffId === d.staffId : (t.category === "porezi" && d.category === "porezi") || words(t.counterparty).some((w) => mine.includes(w))));
}

export type Processed = { emailId: string; kind: string; status: string; note: string; created: string[]; undo: UndoStep[] };

/** Pročita jednu sačuvanu poruku i upiše šta je u njoj našao. */
export async function processEmail(emailId: string, ctx?: Ctx): Promise<Processed> {
  const email = await db.email.findUniqueOrThrow({ where: { id: emailId } });
  const raw: RawEmail = { messageId: email.messageId, fromName: email.fromName, fromAddress: email.fromAddress, subject: email.subject, body: email.body, receivedAt: email.receivedAt };
  const x = extract(raw, ctx ?? (await loadCtx()));
  const created: string[] = [], undo: UndoStep[] = [];
  let review = false;

  for (const d of x.drafts) {
    const needsReview = d.confidence < 70;
    if (d.direction === "odliv" && d.state === "placeno") {
      const bill = await matchingBill(d);
      if (bill) {
        await db.transaction.update({ where: { id: bill.id }, data: { state: "placeno", paidAt: d.date, paidEmailId: emailId } });
        undo.push({ op: "update", model: "transaction", ids: [bill.id], data: { state: "ceka", paidAt: null, paidEmailId: null } });
        continue;
      }
    }
    review ||= needsReview;
    const fee = d.direction === "priliv" && d.childId ? await feeFor(d.childId, d.period, d.date) : undefined;
    const t = await db.transaction.create({
      data: {
        date: d.date, direction: d.direction, amountPara: d.amountPara, category: d.category, counterparty: d.counterparty, description: d.description, reference: d.reference,
        state: d.state, dueAt: d.dueAt, paidAt: d.state === "placeno" ? d.date : null, review: needsReview, confidence: d.confidence, reasons: JSON.stringify(d.reasons),
        period: fee?.period ?? d.period, source: "posta", emailId, childId: d.childId, parentId: d.parentId, staffId: d.staffId, feeId: fee?.id, createdAt: email.receivedAt,
      },
    });
    created.push(t.id);
  }
  if (created.length) undo.push({ op: "delete", model: "transaction", ids: created });
  const paidOnly = x.kind === "transakcija" && !created.length && undo.length > 0;
  const status = x.kind === "transakcija" ? (review ? "za_proveru" : "obradjena") : "ignorisana";
  const note = paidOnly ? "Plaćanje je zatvorilo račun koji je ranije stigao." : x.note;
  await db.email.update({ where: { id: emailId }, data: { kind: x.kind, status, note, parentId: x.parentId ?? null } });
  return { emailId, kind: x.kind, status, note, created, undo };
}

/** Sačuva nove poruke (preskače one koje već postoje) i svaku pročita. Vraća korake za poništavanje. */
export async function importEmails(raws: RawEmail[], source: string) {
  const results: Processed[] = [], emailIds: string[] = [];
  for (const r of [...raws].sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime())) {
    if (await db.email.findUnique({ where: { messageId: r.messageId }, select: { id: true } })) continue;
    const e = await db.email.create({ data: { messageId: r.messageId, fromName: r.fromName, fromAddress: r.fromAddress, subject: r.subject, body: r.body, receivedAt: r.receivedAt, source, attachments: r.attachments?.length ? JSON.stringify(r.attachments) : null } });
    emailIds.push(e.id);
    results.push(await processEmail(e.id));
  }
  // redosled je bitan: prvo se vraćaju izmene i brišu transakcije, pa tek onda poruke
  const undo: UndoStep[] = [{ op: "delete", model: "email", ids: emailIds }, ...results.flatMap((r) => r.undo)];
  return { results, emailIds, undo: emailIds.length ? undo : [] };
}
