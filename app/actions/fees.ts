"use server";
import { revalidatePath } from "next/cache";
import { set } from "date-fns";
import { db } from "@/lib/db";
import { logActivity, ownerActor } from "@/lib/activity";
import { feeState, netFee, paymentsWhere, periodRange } from "@/lib/fees";
import { money, periodLabel } from "@/lib/format";
import { fullName, mn } from "@/lib/utils";
import type { Res } from "./mail";

const done = () => revalidatePath("/", "layout");

/** "Zaduži mesec": napravi zaduženje svakom upisanom detetu koje ga za taj mesec još nema. */
export async function generateMonth(period: string): Promise<Res> {
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(period)) return { ok: false, error: "Mesec nije ispravan." };
  const k = await db.kindergarten.findFirst();
  const { from, to } = periodRange(period);
  const children = await db.child.findMany({ where: { deletedAt: null, status: "upisan", enrolledAt: { lt: to }, fees: { none: { period, deletedAt: null } } } });
  if (!children.length) return { ok: false, error: `Sva upisana deca već imaju zaduženje za ${periodLabel(period)}.` };
  const dueAt = set(from, { date: Math.min(28, k?.feeDueDay ?? 10), hours: 12 });
  const ids: string[] = [];
  for (const c of children) ids.push((await db.fee.create({ data: { childId: c.id, period, amountPara: netFee(c), dueAt } })).id);
  const summary = `Zaduženo: ${mn(ids.length, "dete", "deteta", "dece")} za ${periodLabel(period)}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "fee.generated", summary, undo: [{ op: "delete", model: "fee", ids }] });
  done();
  return { ok: true, summary, activityId: a.id };
}

/** Uplata u gotovini ili na ruke: upisuje se ručno jer za nju nema poruke iz banke. */
export async function cashPayment(feeId: string): Promise<Res> {
  const fee = await db.fee.findUnique({ where: { id: feeId }, include: { payments: paymentsWhere, child: { include: { guardians: { where: { deletedAt: null }, include: { parent: true } } } } } });
  if (!fee) return { ok: false, error: "Zaduženje više ne postoji." };
  const left = feeState(fee, new Date()).left;
  if (!left) return { ok: false, error: "Ovo zaduženje je već plaćeno." };
  const parent = fee.child.guardians.find((g) => g.primary)?.parent ?? fee.child.guardians[0]?.parent;
  const t = await db.transaction.create({
    data: { date: new Date(), paidAt: new Date(), direction: "priliv", amountPara: left, category: "skolarina", counterparty: parent?.name ?? fullName(fee.child), description: `Uplata u gotovini, boravak za ${periodLabel(fee.period)}`, state: "placeno", source: "rucno", childId: fee.childId, parentId: parent?.id, feeId, period: fee.period },
  });
  const summary = `Uplata u gotovini: ${fullName(fee.child)}, ${money(left)} za ${periodLabel(fee.period)}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "fee.cash", summary, entityType: "child", entityId: fee.childId, undo: [{ op: "softDelete", model: "transaction", ids: [t.id] }] });
  done();
  return { ok: true, summary, activityId: a.id };
}

/** Beleži da je roditelju poslata opomena (sama poruka se otvara u programu za poštu). */
export async function logReminder(feeIds: string[]): Promise<Res> {
  const fees = await db.fee.findMany({ where: { id: { in: feeIds } }, include: { child: true } });
  if (!fees.length) return { ok: false, error: "Zaduženje više ne postoji." };
  await db.fee.updateMany({ where: { id: { in: feeIds } }, data: { remindedAt: new Date() } });
  const summary = `Pripremljena opomena za ${fullName(fees[0]!.child)}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "fee.reminded", summary, entityType: "child", entityId: fees[0]!.childId, undo: fees.map((f) => ({ op: "update" as const, model: "fee", ids: [f.id], data: { remindedAt: f.remindedAt?.toISOString() ?? null } })) });
  done();
  return { ok: true, summary, activityId: a.id };
}

/** Račun dobavljača plaćen mimo izvoda (npr. gotovinom). */
export async function markBillPaid(id: string): Promise<Res> {
  const t = await db.transaction.findUnique({ where: { id } });
  if (!t || t.state !== "ceka") return { ok: false, error: "Taj račun je već plaćen." };
  await db.transaction.update({ where: { id }, data: { state: "placeno", paidAt: new Date() } });
  const summary = `Plaćeno: ${t.counterparty}, ${money(t.amountPara)}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "bill.paid", summary, entityType: "transaction", entityId: id, undo: [{ op: "update", model: "transaction", ids: [id], data: { state: "ceka", paidAt: null } }] });
  done();
  return { ok: true, summary, activityId: a.id };
}

/** Prisustvo: status ili null (briše oznaku). Bez dnevnika, jer se menja jednim dodirom. */
export async function setAttendance(childId: string, day: string, status: string | null) {
  const date = new Date(`${day}T12:00:00`);
  if (!status) await db.attendance.deleteMany({ where: { childId, date } });
  else await db.attendance.upsert({ where: { childId_date: { childId, date } }, create: { childId, date, status }, update: { status } });
  revalidatePath("/prisustvo");
  revalidatePath("/");
}
export async function markAllPresent(childIds: string[], day: string): Promise<Res> {
  const date = new Date(`${day}T12:00:00`);
  const have = new Set((await db.attendance.findMany({ where: { date, childId: { in: childIds } }, select: { childId: true } })).map((a) => a.childId));
  const todo = childIds.filter((c) => !have.has(c));
  if (!todo.length) return { ok: false, error: "Svi su već upisani." };
  await db.attendance.createMany({ data: todo.map((childId) => ({ childId, date, status: "prisutan" })) });
  const created = await db.attendance.findMany({ where: { date, childId: { in: todo } }, select: { id: true } });
  const summary = `Upisano prisustvo: ${mn(todo.length, "dete", "deteta", "dece")}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "attendance.all", summary, undo: [{ op: "delete", model: "attendance", ids: created.map((x) => x.id) }] });
  done();
  return { ok: true, summary, activityId: a.id };
}
