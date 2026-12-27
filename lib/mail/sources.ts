import { addDays, subMinutes } from "date-fns";
import { db } from "@/lib/db";
import { feeState, paymentsWhere } from "@/lib/fees";
import { periodLabel, periodOf } from "@/lib/format";
import { fullName } from "@/lib/utils";
import { bankIn, invoice, payrollSheet, plain } from "./templates";
import type { MailSource, RawEmail } from "./types";

/**
 * Probno sanduče. Prvi put kad se pritisne "Proveri poštu" stigne šest novih poruka
 * napravljenih od podataka iz baze (dete koje duguje, obračun zarada, faktura...).
 * Posle toga je sanduče prazno, kao i pravo kad nema novih poruka.
 */
class DemoSource implements MailSource {
  name = "Probno sanduče";
  async fetchNew(): Promise<RawEmail[]> {
    const now = new Date();
    const period = periodOf(now);
    const fees = await db.fee.findMany({ where: { deletedAt: null, period }, include: { payments: paymentsWhere, child: { include: { guardians: { where: { deletedAt: null }, include: { parent: true } } } } }, orderBy: { child: { lastName: "asc" } } });
    const open = fees.filter((f) => feeState(f, now).left > 0 && f.child.guardians.length);
    const staff = await db.staff.findMany({ where: { deletedAt: null, active: true }, orderBy: { startedAt: "asc" } });
    const out: RawEmail[] = [];
    const a = open[0], b = open[1];
    if (a) {
      const p = a.child.guardians.find((g) => g.primary)?.parent ?? a.child.guardians[0]!.parent;
      out.push(bankIn({ id: "demo-novo-1", at: subMinutes(now, 95), payer: p.name, address: p.address ?? undefined, amount: feeState(a, now).left, purpose: `Vrtić ${periodLabel(period, true)} ${fullName(a.child)}`, ref: a.child.paymentRef, upper: true }));
    }
    if (b) out.push(bankIn({ id: "demo-novo-2", at: subMinutes(now, 80), payer: "Stanković Radmila", address: "Futoška 12, Novi Sad", amount: feeState(b, now).left, purpose: `vrtic za ${b.child.firstName}` }));
    out.push(invoice({ id: "demo-novo-3", at: subMinutes(now, 62), from: "Mlekara Pašnjak", address: "fakture@mlekarapasnjak.example", no: `${now.getFullYear()}-2291`, what: "mlečni proizvodi", items: [["Mleko 2,8% 1l x 120", 1560000], ["Jogurt 1l x 60", 870000], ["Sir sitni 5 kg", 425000]], due: addDays(now, 14) }));
    if (staff.length) out.push(payrollSheet({ id: "demo-novo-4", at: subMinutes(now, 41), period, payOn: addDays(now, 8), staff: staff.map((s) => ({ name: s.name, net: s.salaryPara })), tax: Math.round((staff.reduce((x, s) => x + s.salaryPara, 0) * 0.62) / 100) * 100 }));
    const parent = await db.parent.findFirst({ where: { deletedAt: null, email: { not: null }, guardians: { some: { deletedAt: null, child: { status: "upisan" } } } }, include: { guardians: { include: { child: true } } }, orderBy: { name: "desc" } });
    if (parent) out.push(plain({ id: "demo-novo-5", at: subMinutes(now, 25), fromName: parent.name, fromAddress: parent.email!, subject: "Odsustvo", body: `Poštovana,\n\n${parent.guardians[0]!.child.firstName} sutra i prekosutra ne dolazi u vrtić, ima temperaturu. Javićemo kad se oporavi.\n\nPozdrav,\n${parent.name}` }));
    out.push(plain({ id: "demo-novo-6", at: subMinutes(now, 12), fromName: "Didakta Plus", fromAddress: "novosti@didaktaplus.example", subject: "Novogodišnja akcija: -20% na drvene igračke", body: "Poštovani,\n\ndo kraja meseca važi popust od 20% na sve drvene igračke i slagalice.\n\nPogledajte ponudu na našem sajtu.\n\nAko ne želite da primate ove poruke, odjavite se." }));
    return out;
  }
}

export function mailSource(): MailSource {
  if (process.env.MAIL_SOURCE === "imap") {
    // učitava se tek kad je uključen, da demo ne zavisi od IMAP biblioteke
    return { name: `IMAP (${process.env.IMAP_USER})`, fetchNew: async (since) => (await import("./imap")).fetchImap(since) };
  }
  return new DemoSource();
}
export const mailSourceInfo = () => ({ kind: process.env.MAIL_SOURCE === "imap" ? "imap" : "demo", user: process.env.IMAP_USER || null, host: process.env.IMAP_HOST || null });
