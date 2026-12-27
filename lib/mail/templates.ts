import { format } from "date-fns";
import { money, periodLabel } from "@/lib/format";
import type { RawEmail } from "./types";

// Tekstovi probnih poruka. Koristi ih seed (istorija) i demo sanduče ("Proveri poštu").
// Namerno liče na prave: obaveštenja banke, fakture dobavljača, obračun zarada, poruke roditelja.

export const BANK = { name: "Dunav banka", address: "obavestenja@dunavbanka.example" };
export const ACCOUNT = "325-9500700031245-88";
const d = (x: Date) => format(x, "dd.MM.yyyy.");
const rsd = (para: number) => `${money(para, { para: true, bare: true })} RSD`;
const strip = (s: string) => s.replace(/đ/g, "dj").replace(/Đ/g, "Dj").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function bankIn(o: { id: string; at: Date; payer: string; address?: string; amount: number; purpose: string; ref?: string; upper?: boolean }): RawEmail {
  const payer = o.upper ? strip(o.payer.split(" ").reverse().join(" ")).toUpperCase() : o.payer;
  return {
    messageId: o.id, fromName: BANK.name, fromAddress: BANK.address, receivedAt: o.at, subject: "Obaveštenje o prilivu sredstava",
    body: `Poštovani,\n\nobaveštavamo Vas da je na račun ${ACCOUNT} evidentiran priliv.\n\nPlatilac: ${payer}${o.address ? ", " + o.address : ""}\nIznos: ${rsd(o.amount)}\nSvrha uplate: ${o.purpose}\n${o.ref ? `Poziv na broj: ${o.ref}\n` : ""}Datum valute: ${d(o.at)}\n\nDunav banka a.d.\nOvo je automatska poruka, molimo Vas da na nju ne odgovarate.`,
  };
}
export function bankOut(o: { id: string; at: Date; to: string; amount: number; purpose: string; ref?: string }): RawEmail {
  return {
    messageId: o.id, fromName: BANK.name, fromAddress: BANK.address, receivedAt: o.at, subject: "Obaveštenje o odlivu sredstava",
    body: `Poštovani,\n\nsa računa ${ACCOUNT} evidentiran je odliv. Nalog je izvršen.\n\nPrimalac: ${o.to}\nIznos: ${rsd(o.amount)}\nSvrha plaćanja: ${o.purpose}\n${o.ref ? `Poziv na broj: ${o.ref}\n` : ""}Datum valute: ${d(o.at)}\n\nDunav banka a.d.\nOvo je automatska poruka, molimo Vas da na nju ne odgovarate.`,
  };
}
export function invoice(o: { id: string; at: Date; from: string; address: string; no: string; what: string; items: [string, number][]; due: Date }): RawEmail {
  const total = o.items.reduce((a, [, n]) => a + n, 0);
  return {
    messageId: o.id, fromName: o.from, fromAddress: o.address, receivedAt: o.at, subject: `Faktura br. ${o.no} – ${o.what}`, attachments: [`faktura-${o.no.replace(/\//g, "-")}.pdf`],
    body: `Poštovani,\n\nu prilogu Vam dostavljamo fakturu br. ${o.no}.\n\nKupac: PU Vrtić Maslačak, Novi Sad\nDatum izdavanja: ${d(o.at)}\n\n${o.items.map(([name, n]) => `${name} ........ ${rsd(n)}`).join("\n")}\n\nUkupno za uplatu: ${rsd(total)}\nRok plaćanja: ${d(o.due)}\n\nHvala na saradnji.\n${o.from}`,
  };
}
export function payrollSheet(o: { id: string; at: Date; period: string; payOn: Date; staff: { name: string; net: number }[]; tax: number }): RawEmail {
  return {
    messageId: o.id, fromName: "Agencija Bilans", fromAddress: "zarade@agencijabilans.example", receivedAt: o.at, subject: `Obračun zarada za ${periodLabel(o.period)}`, attachments: [`obracun-zarada-${o.period}.pdf`],
    body: `Poštovana,\n\nu prilogu je obračun zarada za ${periodLabel(o.period)}. Neto iznosi za isplatu:\n\n${o.staff.map((s, i) => `${i + 1}. ${s.name} ........ ${money(s.net, { para: true, bare: true })}`).join("\n")}\n\nPorezi i doprinosi ukupno: ${rsd(o.tax)}\nDatum isplate: ${d(o.payOn)}\n\nSrdačan pozdrav,\nAgencija Bilans`,
  };
}
export function plain(o: { id: string; at: Date; fromName: string; fromAddress: string; subject: string; body: string }): RawEmail {
  return { messageId: o.id, fromName: o.fromName, fromAddress: o.fromAddress, receivedAt: o.at, subject: o.subject, body: o.body };
}
