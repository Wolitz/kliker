import { db } from "@/lib/db";

/**
 * Svaka radnja koja nešto menja upisuje jedan red u dnevnik.
 * Ako se može vratiti, uz nju se čuvaju i koraci koji je poništavaju.
 * "Poništi" u obaveštenju i "Poništi" u dnevniku koriste isti kod (undoActivity).
 */
export type UndoStep =
  | { op: "update"; model: string; ids: string[]; data: Record<string, unknown> }
  | { op: "delete"; model: string; ids: string[] } // briše redove koje je radnja napravila
  | { op: "softDelete"; model: string; ids: string[] }
  | { op: "restore"; model: string; ids: string[] };

export type Actor = { actorType: "direktor" | "posta" | "sistem"; actorName: string };
export async function ownerActor(): Promise<Actor> {
  const k = await db.kindergarten.findFirst({ select: { ownerName: true } });
  return { actorType: "direktor", actorName: k?.ownerName ?? "Direktorka" };
}
export const mailActor: Actor = { actorType: "posta", actorName: "Čitač pošte" };

export async function logActivity(a: Actor & { verb: string; summary: string; entityType?: string; entityId?: string; undo?: UndoStep[]; at?: Date }) {
  return db.activity.create({
    data: { at: a.at ?? new Date(), actorType: a.actorType, actorName: a.actorName, verb: a.verb, summary: a.summary, entityType: a.entityType, entityId: a.entityId, undo: a.undo?.length ? JSON.stringify(a.undo) : null },
  });
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
function revive(data: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) out[k] = typeof v === "string" && ISO.test(v) ? new Date(v) : v;
  return out;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const delegate = (model: string) => (db as any)[model];

export async function undoActivity(id: string): Promise<{ ok: boolean; message: string }> {
  const a = await db.activity.findUnique({ where: { id } });
  if (!a) return { ok: false, message: "Taj unos više ne postoji." };
  if (a.undoneAt) return { ok: false, message: "Već je poništeno." };
  if (!a.undo) return { ok: false, message: "Ovo se ne može poništiti." };
  const steps = (JSON.parse(a.undo) as UndoStep[]).slice().reverse();
  for (const s of steps) {
    const d = delegate(s.model);
    const where = { id: { in: s.ids } };
    if (s.op === "update") await d.updateMany({ where, data: revive(s.data) });
    else if (s.op === "delete") await d.deleteMany({ where });
    else if (s.op === "softDelete") await d.updateMany({ where, data: { deletedAt: new Date() } });
    else if (s.op === "restore") await d.updateMany({ where, data: { deletedAt: null } });
  }
  await db.activity.update({ where: { id }, data: { undoneAt: new Date() } });
  return { ok: true, message: `Poništeno: ${a.summary}` };
}
