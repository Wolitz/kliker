"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { logActivity, ownerActor, undoActivity, type UndoStep } from "@/lib/activity";
import { COLOURS } from "@/lib/categories";
import { feeState, paymentsWhere } from "@/lib/fees";
import { resources, type FormValues, type ResourceKey } from "@/lib/resources";

export type SaveResult = { ok: true; id: string; activityId: string; summary: string } | { ok: false; error: string; field?: string };

const valuesSchema = z.record(z.string(), z.union([z.string(), z.boolean()]));
const INT_DEFAULTS: Record<string, number> = { discountPct: 0 };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const delegate = (model: string) => (db as any)[model];

function coerce(key: ResourceKey, values: FormValues, creating: boolean): { data: Record<string, unknown>; virtual: Record<string, unknown> } | { error: string; field: string } {
  const data: Record<string, unknown> = {}, virtual: Record<string, unknown> = {};
  for (const f of resources[key].fields) {
    if (f.createOnly && !creating) continue;
    const raw = values[f.name];
    let v: unknown;
    if (f.type === "bool") v = Boolean(raw);
    else {
      const s = typeof raw === "string" ? raw.trim() : "";
      if (!s) {
        if (f.required) return { error: `Upišite polje „${f.label}“.`, field: f.name };
        v = f.name in INT_DEFAULTS ? INT_DEFAULTS[f.name] : null;
      } else if (f.type === "number") {
        v = parseInt(s, 10);
        if (Number.isNaN(v) || (v as number) < 0) return { error: `„${f.label}“ treba da bude ceo broj.`, field: f.name };
      } else if (f.type === "money") {
        // "32.000", "32000" i "32.000,50" znače isto što i na uplatnici
        const n = parseFloat(s.replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
        if (Number.isNaN(n) || n < 0) return { error: `„${f.label}“ treba da bude iznos u dinarima.`, field: f.name };
        v = Math.round(n * 100);
      } else if (f.type === "date") {
        const d = new Date(`${s}T12:00:00`);
        if (Number.isNaN(d.getTime())) return { error: `„${f.label}“ nije ispravan datum.`, field: f.name };
        v = d;
      } else if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(s)) return { error: "Adresa e-pošte nije ispravna.", field: f.name };
      else if (f.name === "period" && !/^20\d{2}-(0[1-9]|1[0-2])$/.test(s)) return { error: "Mesec upišite kao 2026-12.", field: f.name };
      else v = s;
    }
    if (f.virtual) virtual[f.name] = v; else data[f.name] = v;
  }
  return { data, virtual };
}

/** Ručno upisana uplata roditelja zatvara najstarije neplaćeno zaduženje deteta. */
async function openFee(childId: string) {
  const fees = await db.fee.findMany({ where: { childId, deletedAt: null }, include: { payments: paymentsWhere }, orderBy: { period: "asc" } });
  return fees.find((f) => feeState(f, new Date()).left > 0);
}

export async function saveRecord(key: ResourceKey, id: string | null, input: FormValues): Promise<SaveResult> {
  const res = resources[key];
  const parsed = valuesSchema.safeParse(input);
  if (!res || !parsed.success) return { ok: false, error: "Obrazac nije ispravno popunjen." };
  const c = coerce(key, parsed.data, !id);
  if ("error" in c) return { ok: false, error: c.error, field: c.field };
  const { data, virtual } = c;
  const d = delegate(res.model);
  const actor = await ownerActor();
  if (key === "kindergarten" && data.ownerName) data.ownerFirstName = String(data.ownerName).split(/\s+/)[0];
  if (key === "transaction") {
    data.review = false; // čovek je pogledao
    if (data.state === "placeno") data.paidAt = data.date; else data.paidAt = null;
  }

  try {
    if (!id) {
      const extra: UndoStep[] = [];
      if (key === "child") {
        const k = await db.kindergarten.findFirst();
        data.feePara = data.feePara ?? k?.defaultFeePara ?? 0;
        if (!data.paymentRef) data.paymentRef = `500-${String((await db.child.count()) + 1).padStart(3, "0")}`;
      }
      if (key === "staff") data.colour = data.colour ?? COLOURS[0];
      if (key === "transaction") {
        data.source = "rucno";
        if (data.direction === "priliv" && data.childId) { const f = await openFee(String(data.childId)); if (f) { data.feeId = f.id; data.period = f.period; } }
      }
      if (key === "fee" && (await db.fee.findFirst({ where: { childId: String(data.childId), period: String(data.period), deletedAt: null } }))) return { ok: false, error: "To dete već ima zaduženje za taj mesec.", field: "period" };
      const row = await d.create({ data });
      if (key === "parent" && virtual.childId) {
        const g = await db.guardian.create({ data: { parentId: row.id, childId: String(virtual.childId), relation: String(virtual.relation ?? "majka") } });
        extra.push({ op: "delete", model: "guardian", ids: [g.id] });
      }
      const summary = `Dodato: ${res.sta} „${res.title(row)}“`;
      const a = await logActivity({ ...actor, verb: `${key}.created`, summary, entityType: key, entityId: row.id, undo: [res.softDelete ? { op: "softDelete", model: res.model, ids: [row.id] } : { op: "delete", model: res.model, ids: [row.id] }, ...extra] });
      revalidatePath("/", "layout");
      return { ok: true, id: row.id, activityId: a.id, summary };
    }

    const before = await d.findUnique({ where: { id } });
    if (!before) return { ok: false, error: "Taj zapis više ne postoji." };
    if (key === "child" && data.status === "ispisan" && before.status !== "ispisan") data.leftAt = new Date();
    if (key === "child" && data.feePara == null) delete data.feePara;
    if (key === "child" && !data.paymentRef) delete data.paymentRef;
    if (key === "transaction" && data.direction === "priliv" && data.childId && data.childId !== before.childId) { const f = await openFee(String(data.childId)); data.feeId = f?.id ?? null; data.period = f?.period ?? before.period; }
    if (key === "transaction" && !data.childId && before.feeId) data.feeId = null;
    const prev: Record<string, unknown> = {};
    for (const k of Object.keys(data)) {
      const a = before[k], b = data[k];
      const same = a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
      if (!same) prev[k] = a instanceof Date ? a.toISOString() : a;
    }
    const row = await d.update({ where: { id }, data });
    const summary = `Izmenjeno: ${res.sta} „${res.title(row)}“`;
    const a = await logActivity({ ...actor, verb: `${key}.edited`, summary, entityType: key, entityId: id, undo: Object.keys(prev).length ? [{ op: "update", model: res.model, ids: [id], data: prev }] : undefined });
    revalidatePath("/", "layout");
    return { ok: true, id, activityId: a.id, summary };
  } catch (e) {
    const msg = e instanceof Error && /Unique constraint/.test(e.message) ? "Takav zapis već postoji (isti poziv na broj)." : "Čuvanje nije uspelo. Ništa nije promenjeno.";
    return { ok: false, error: msg };
  }
}

export async function deleteRecord(key: ResourceKey, id: string): Promise<SaveResult> {
  const res = resources[key];
  if (!res.softDelete) return { ok: false, error: "Ovo se ne može obrisati." };
  const d = delegate(res.model);
  const row = await d.findUnique({ where: { id } });
  if (!row) return { ok: false, error: "Taj zapis više ne postoji." };
  await d.update({ where: { id }, data: { deletedAt: new Date() } });
  const summary = `Obrisano: ${res.sta} „${res.title(row)}“`;
  const a = await logActivity({ ...(await ownerActor()), verb: `${key}.deleted`, summary, entityType: key, entityId: id, undo: [{ op: "restore", model: res.model, ids: [id] }] });
  revalidatePath("/", "layout");
  return { ok: true, id, activityId: a.id, summary };
}

export async function undoAction(activityId: string) {
  const r = await undoActivity(activityId);
  revalidatePath("/", "layout");
  return r;
}
