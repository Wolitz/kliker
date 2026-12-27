"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { logActivity, mailActor, ownerActor, type UndoStep } from "@/lib/activity";
import { catLabel } from "@/lib/categories";
import { importEmails, processEmail, type Processed } from "@/lib/mail/process";
import { mailSource } from "@/lib/mail/sources";
import { BANK } from "@/lib/mail/templates";
import type { RawEmail } from "@/lib/mail/types";
import { mn } from "@/lib/utils";

export type Res = { ok: true; summary: string; activityId?: string; id?: string; detail?: string } | { ok: false; error: string };
const done = () => revalidatePath("/", "layout");

function describe(results: Processed[]) {
  const tx = results.reduce((a, r) => a + r.created.length, 0);
  const review = results.filter((r) => r.status === "za_proveru").length;
  const closed = results.filter((r) => r.kind === "transakcija" && !r.created.length).length;
  const other = results.filter((r) => r.kind !== "transakcija").length;
  return [tx ? mn(tx, "nova transakcija", "nove transakcije", "novih transakcija") : null, closed ? mn(closed, "zatvoren račun", "zatvorena računa", "zatvorenih računa") : null,
    review ? `${review} za proveru` : null, other ? `${other} bez transakcije` : null].filter(Boolean).join(", ");
}

async function finish(raws: RawEmail[], source: string, empty: string): Promise<Res> {
  const { results, emailIds, undo } = await importEmails(raws, source);
  if (!emailIds.length) return { ok: true, summary: empty };
  const summary = `Pročitano: ${mn(emailIds.length, "poruka", "poruke", "poruka")}`;
  const a = await logActivity({ ...mailActor, verb: "mail.imported", summary: `${summary} (${describe(results)})`, undo });
  done();
  return { ok: true, summary, detail: describe(results), activityId: a.id, id: emailIds.length === 1 ? emailIds[0] : undefined };
}

/** "Proveri poštu": preuzme nove poruke iz izvora (demo ili IMAP) i pročita ih. */
export async function checkMail(): Promise<Res> {
  const k = await db.kindergarten.findFirst();
  try {
    const raws = await mailSource().fetchNew(k?.lastMailCheckAt ?? null);
    const r = await finish(raws, process.env.MAIL_SOURCE === "imap" ? "imap" : "demo", "Nema novih poruka.");
    await db.kindergarten.updateMany({ data: { lastMailCheckAt: new Date() } });
    done();
    return r;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? `Pošta nije preuzeta: ${e.message}` : "Pošta nije preuzeta." };
  }
}

/** Ručno dodata poruka: nalepljen tekst ili .eml fajlovi sačuvani iz programa za poštu. */
export async function addMail(form: FormData): Promise<Res> {
  const raws: RawEmail[] = [];
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length) {
    const { parseRaw } = await import("@/lib/mail/imap");
    for (const f of files.slice(0, 50)) {
      if (f.size > 5_000_000) return { ok: false, error: `Fajl „${f.name}“ je veći od 5 MB.` };
      raws.push(await parseRaw(Buffer.from(await f.arrayBuffer()), `rucno-${f.name}-${f.size}`));
    }
  }
  const body = String(form.get("body") ?? "").trim();
  if (body) {
    const from = String(form.get("from") ?? "").trim();
    const m = from.match(/^(.*?)\s*<?([^\s<>]+@[^\s<>]+)>?$/);
    raws.push({ messageId: `rucno-${Date.now()}`, fromName: (m?.[1] || m?.[2] || from || "Nepoznat pošiljalac").trim(), fromAddress: m?.[2] ?? "", subject: String(form.get("subject") ?? "").trim() || "(bez naslova)", body, receivedAt: new Date() });
  }
  if (!raws.length) return { ok: false, error: "Nalepite tekst poruke ili izaberite .eml fajl." };
  return finish(raws, "rucno", "Te poruke su već uvezene.");
}

/** Briše ono što je ranije pročitano iz poruke i čita je ponovo (npr. posle novog pravila). */
export async function reprocess(emailId: string): Promise<Res> {
  const old = await db.transaction.findMany({ where: { emailId, deletedAt: null }, select: { id: true } });
  const paid = await db.transaction.findMany({ where: { paidEmailId: emailId, deletedAt: null } });
  const undo: UndoStep[] = [];
  if (old.length) { await db.transaction.updateMany({ where: { id: { in: old.map((t) => t.id) } }, data: { deletedAt: new Date() } }); undo.push({ op: "restore", model: "transaction", ids: old.map((t) => t.id) }); }
  for (const t of paid) {
    await db.transaction.update({ where: { id: t.id }, data: { state: "ceka", paidAt: null, paidEmailId: null } });
    undo.push({ op: "update", model: "transaction", ids: [t.id], data: { state: "placeno", paidAt: t.paidAt?.toISOString() ?? null, paidEmailId: emailId } });
  }
  const r = await processEmail(emailId);
  const e = await db.email.findUniqueOrThrow({ where: { id: emailId } });
  const summary = `Ponovo pročitana poruka „${e.subject}“`;
  const a = await logActivity({ ...(await ownerActor()), verb: "mail.reprocessed", summary, entityType: "email", entityId: emailId, undo: [...undo, ...r.undo] });
  done();
  return { ok: true, summary, detail: r.note, activityId: a.id };
}

async function settle(emailId: string | null) {
  if (!emailId) return;
  const left = await db.transaction.count({ where: { emailId, deletedAt: null, review: true } });
  if (!left) await db.email.updateMany({ where: { id: emailId, status: "za_proveru" }, data: { status: "obradjena" } });
}

/** "U redu je": direktorka potvrđuje ono što je čitač predložio. */
export async function confirmTx(id: string): Promise<Res> {
  const t = await db.transaction.update({ where: { id }, data: { review: false } });
  await settle(t.emailId);
  const summary = `Potvrđeno: ${t.counterparty}, ${catLabel(t.category).toLowerCase()}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "transaction.confirmed", summary, entityType: "transaction", entityId: id, undo: [{ op: "update", model: "transaction", ids: [id], data: { review: true } }, ...(t.emailId ? [{ op: "update" as const, model: "email", ids: [t.emailId], data: { status: "za_proveru" } }] : [])] });
  done();
  return { ok: true, summary, activityId: a.id };
}

/** "Ovo nije transakcija": skloni sve što je iz poruke upisano. */
export async function ignoreEmail(emailId: string): Promise<Res> {
  const e = await db.email.findUniqueOrThrow({ where: { id: emailId } });
  const tx = await db.transaction.findMany({ where: { emailId, deletedAt: null }, select: { id: true } });
  await db.transaction.updateMany({ where: { id: { in: tx.map((t) => t.id) } }, data: { deletedAt: new Date() } });
  await db.email.update({ where: { id: emailId }, data: { status: "ignorisana", kind: "nebitno" } });
  const summary = `Poruka „${e.subject}“ označena kao nebitna`;
  const a = await logActivity({ ...(await ownerActor()), verb: "mail.ignored", summary, entityType: "email", entityId: emailId, undo: [{ op: "restore", model: "transaction", ids: tx.map((t) => t.id) }, { op: "update", model: "email", ids: [emailId], data: { status: e.status, kind: e.kind } }] });
  done();
  return { ok: true, summary, activityId: a.id };
}

/** Od ispravljene transakcije napravi pravilo, da sledeći put ne mora da se ispravlja. */
export async function ruleFromTx(txId: string): Promise<Res> {
  const t = await db.transaction.findUniqueOrThrow({ where: { id: txId }, include: { email: true } });
  const fromBank = !t.email || t.email.fromAddress === BANK.address || /priliv|odliv/i.test(t.email.subject);
  const field = fromBank ? "tekst" : "posiljalac";
  const pattern = fromBank ? t.counterparty : t.email!.fromAddress || t.email!.fromName;
  if (await db.rule.findFirst({ where: { deletedAt: null, field, pattern } })) return { ok: false, error: "Takvo pravilo već postoji." };
  const rule = await db.rule.create({ data: { field, pattern, category: t.category } });
  const summary = `Novo pravilo: „${pattern}“ je uvek ${catLabel(t.category).toLowerCase()}`;
  const a = await logActivity({ ...(await ownerActor()), verb: "rule.created", summary, entityType: "rule", entityId: rule.id, undo: [{ op: "softDelete", model: "rule", ids: [rule.id] }] });
  done();
  return { ok: true, summary, activityId: a.id };
}
