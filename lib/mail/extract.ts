import { addDays } from "date-fns";
import { CATEGORIES, type Category } from "@/lib/categories";
import { periodLabel } from "@/lib/format";
import type { Ctx, Draft, Extraction, RawEmail } from "./types";

// Čitač pošte. Čista funkcija: poruka + kontekst -> pronađene transakcije.
// Nema mreže ni baze, pa se isti kod koristi za demo sanduče, ručni unos i IMAP.
// Ako se kasnije doda jezički model, on ide ovde, iza iste funkcije extract().

/** Mala slova, bez kvačica (banke ih često izostave), jedan razmak. */
export function norm(s: string) {
  return s.toLowerCase().replace(/đ/g, "dj").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}
const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
/** Isto ime bez obzira na redosled ("PETROVIC MARKO" = "Marko Petrović"). */
export function sameName(a: string, b: string) {
  const ta = tokens(a), tb = tokens(b);
  if (ta.length < 2 || tb.length < 2) return false;
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return short.every((t) => long.includes(t));
}
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s\-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/** "Iznos: 24.000,00 RSD" -> { iznos: "24.000,00 RSD" } (ključevi su normalizovani). */
function readFields(body: string) {
  const out: Record<string, string> = {};
  for (const line of body.split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i < 2 || i > 40) continue;
    const k = norm(line.slice(0, i)), v = line.slice(i + 1).trim();
    if (v && !(k in out)) out[k] = v;
  }
  return out;
}
const pick = (f: Record<string, string>, keys: string[]) => { for (const k of keys) if (f[k]) return f[k]; return undefined; };

const NUM = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?`;
const toPara = (whole: string, dec?: string) => parseInt(whole.replace(/\./g, ""), 10) * 100 + (dec ? parseInt(dec.padEnd(2, "0"), 10) : 0);
function firstAmount(s: string | undefined) {
  const m = s?.match(new RegExp(NUM));
  return m ? toPara(m[1]!, m[2]) : undefined;
}
/** Svi iznosi uz koje stoji valuta ("12.500,00 RSD", "din 800"). */
function currencyAmounts(text: string) {
  const out: number[] = [];
  for (const m of norm(text).matchAll(new RegExp(`${NUM}\\s*(?:rsd|din\\b\\.?|dinara)`, "g"))) out.push(toPara(m[1]!, m[2]));
  for (const m of norm(text).matchAll(new RegExp(`(?:rsd|din\\.?)\\s*${NUM}`, "g"))) out.push(toPara(m[1]!, m[2]));
  return out;
}
function parseDate(s: string | undefined) {
  const m = s?.match(/(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/);
  if (!m) return undefined;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

const MONTH_RX = [/\bjanuar/, /\bfebruar/, /\bmart(a|u)?\b/, /\bapril/, /\bmaj(a|u)?\b/, /\bjun(a|u|i)?\b/, /\bjul(a|u|i)?\b/, /\bavgust/, /\bseptemb/, /\boktob/, /\bnovemb/, /\bdecemb/];
/** Na koji mesec se uplata odnosi ("vrtić za novembar", "boravak 11/2026"). */
export function detectPeriod(text: string, ref: Date): string | undefined {
  const n = norm(text);
  let month = MONTH_RX.findIndex((rx) => rx.test(n)) + 1;
  let year: number | undefined;
  const num = n.match(/(?<![\d.\/-])(0?[1-9]|1[0-2])\s?[\/.-]\s?(20\d{2})\b/);
  if (!month && num) { month = Number(num[1]); year = Number(num[2]); }
  if (!month) return undefined;
  year ??= Number(n.match(/\b(20\d{2})\b/)?.[1]) || undefined;
  if (!year) { year = ref.getFullYear(); if (month > ref.getMonth() + 2) year -= 1; }
  return `${year}-${String(month).padStart(2, "0")}`;
}

// Redosled je bitan: "vodoinstalater" je popravka, ne voda.
const KEYWORDS: [Category, RegExp][] = [
  ["porezi", /porez|doprinos|poreska uprava|\bpio\b/],
  ["plate", /\bzarad|\bplat[aeu]\b|licni dohod/],
  ["kirija", /zakup|kirij|\bnajam/],
  ["odrzavanje", /popravk|servis|majstor|odrzavanj|moler|vodoinstal|elektricar/],
  ["rezije", /struj|elektricn|elektrosnab|vodovod|\bvod[aeu]\b|grejanj|toplan|internet|telefon|komunal|\bgas\b|smec/],
  ["hrana", /pekar|mlekar|mesar|hleb|mleko|mlecn|voce|povrce|vocar|namirnic|piljar|ketering|\bhran|prehramben|\bmeso\b|jaja/],
  ["higijena", /higijen|ciscenj|\bhemij|toalet|sapun|dezinfek|pelene/],
  ["materijal", /didakti|igrack|papir|bojic|knjizar|kancelarijsk|potrosni|slikovnic|plastelin/],
  ["usluge", /knjigovod|advokat|osiguranj|sanitarn|obezbedjenj|bilans/],
];
function categorise(e: RawEmail, primary: string, secondary: string, ctx: Ctx, dir: "priliv" | "odliv"): { category: Category; why: string } | undefined {
  const sender = norm(`${e.fromName} ${e.fromAddress}`), all = norm(`${e.subject} ${e.body}`);
  for (const r of ctx.rules) {
    if (CATEGORIES[r.category as Category]?.dir !== dir) continue;
    const p = norm(r.pattern);
    if (p && (r.field === "posiljalac" ? sender.includes(p) : all.includes(p))) return { category: r.category as Category, why: `Vaše pravilo: „${r.pattern}“` };
  }
  if (dir === "priliv") return undefined;
  for (const text of [norm(primary), norm(secondary)]) {
    for (const [cat, rx] of KEYWORDS) { const m = text.match(rx); if (m) return { category: cat, why: `Reč „${m[0].trim()}“ u poruci` }; }
  }
  return undefined;
}

function inflow(e: RawEmail, f: Record<string, string>, ctx: Ctx): Extraction {
  const amount = firstAmount(pick(f, ["iznos", "iznos uplate", "iznos priliva"])) ?? Math.max(0, ...currencyAmounts(e.body));
  if (!amount) return { kind: "nebitno", drafts: [], note: "Banka javlja priliv, ali iznos nije pronađen u poruci." };
  const payerRaw = (pick(f, ["platilac", "nalogodavac", "uplatilac", "duznik"]) ?? "").split(",")[0]!.trim();
  const svrha = pick(f, ["svrha uplate", "svrha placanja", "svrha", "svrha doznake"]) ?? "";
  const reference = pick(f, ["poziv na broj", "poziv na broj odobrenja", "model i poziv na broj"]);
  const date = parseDate(pick(f, ["datum valute", "datum prometa", "datum"])) ?? e.receivedAt;
  const ns = norm(svrha), nref = norm(reference ?? "");
  const base = { direction: "priliv" as const, amountPara: amount, date, state: "placeno" as const, reference, description: svrha || e.subject };

  const rule = categorise(e, "", "", ctx, "priliv");
  if (/subvencij|gradska uprava|sekretarijat|budzet|ministarstv/.test(norm(`${payerRaw} ${svrha}`))) {
    return { kind: "transakcija", note: "Subvencija ili uplata iz budžeta.", drafts: [{ ...base, category: "subvencije", counterparty: titleCase(payerRaw), period: detectPeriod(svrha, date), confidence: 92, reasons: ["Platilac je gradska ili državna uprava"] }] };
  }

  const parent = ctx.parents.find((p) => sameName(p.name, payerRaw));
  const ofParent = parent ? ctx.children.filter((c) => c.parents.some((p) => p.id === parent.id)) : [];
  // padeži: "za Sofiju", "za Luku" -> poredi se osnova imena na početku reči
  const has = (word: string) => new RegExp("\\b" + norm(word).slice(0, Math.max(3, norm(word).length - 1))).test(ns);
  const named = (c: Ctx["children"][number]) => has(c.firstName);
  const period = detectPeriod(svrha, date);
  const counterparty = parent?.name ?? titleCase(payerRaw || e.fromName);
  const mk = (c: Ctx["children"][number] | undefined, confidence: number, reasons: string[], amt = amount): Draft => ({
    ...base, amountPara: amt, category: rule?.category ?? (c || /vrtic|boravak|skolarin|clanarin|obdanist|jaslic/.test(ns) ? "skolarina" : "ostali_prihodi"),
    counterparty, childId: c?.id, parentId: parent?.id, period, confidence, reasons: [...reasons, ...(rule ? [rule.why] : [])],
  });

  const byRef = nref ? ctx.children.find((c) => nref.replace(/\s/g, "").includes(norm(c.paymentRef).replace(/\s/g, ""))) : undefined;
  if (byRef) return { kind: "transakcija", note: "Uplata prepoznata po pozivu na broj.", drafts: [mk(byRef, 97, [`Poziv na broj ${byRef.paymentRef}`])] };
  if (ofParent.length === 1) return { kind: "transakcija", note: "Uplata prepoznata po imenu roditelja.", drafts: [mk(ofParent[0], 90, [`Platilac je roditelj: ${parent!.name}`])] };
  if (ofParent.length > 1) {
    const one = ofParent.filter(named);
    if (one.length === 1) return { kind: "transakcija", note: "Uplata prepoznata po roditelju i imenu deteta.", drafts: [mk(one[0], 88, [`Platilac je roditelj: ${parent!.name}`, "Ime deteta je u svrsi uplate"])] };
    if (ofParent.reduce((a, c) => a + c.netFee, 0) === amount) {
      return { kind: "transakcija", note: "Jedna uplata za više dece, podeljena po detetu.", drafts: ofParent.map((c) => mk(c, 85, [`Platilac je roditelj: ${parent!.name}`, "Iznos je zbir zaduženja za svu decu"], c.netFee)) };
    }
    return { kind: "transakcija", note: "Roditelj ima više dece, proverite na koje se uplata odnosi.", drafts: [mk(ofParent[0], 55, [`Platilac je roditelj: ${parent!.name}`, "Nije jasno za koje dete"])] };
  }
  const full = ctx.children.filter((c) => named(c) && has(c.lastName));
  if (full.length === 1) return { kind: "transakcija", note: "Uplata prepoznata po imenu deteta u svrsi.", drafts: [mk(full[0], 80, ["Ime i prezime deteta su u svrsi uplate"])] };
  const first = ctx.children.filter(named);
  if (first.length === 1) return { kind: "transakcija", note: "U svrsi je samo ime deteta, proverite.", drafts: [mk(first[0], 55, ["Samo ime deteta je u svrsi uplate", "Platilac nije među roditeljima"])] };
  return { kind: "transakcija", note: "Priliv nije povezan ni sa jednim detetom.", drafts: [mk(undefined, 40, ["Platilac nije među roditeljima", "Nema poziva na broj"])] };
}

function outflow(e: RawEmail, f: Record<string, string>, ctx: Ctx): Extraction {
  const amount = firstAmount(pick(f, ["iznos", "iznos naloga", "iznos odliva"])) ?? Math.max(0, ...currencyAmounts(e.body));
  if (!amount) return { kind: "nebitno", drafts: [], note: "Banka javlja odliv, ali iznos nije pronađen u poruci." };
  const to = (pick(f, ["primalac", "korisnik", "poverilac"]) ?? "").split(",")[0]!.trim();
  const svrha = pick(f, ["svrha placanja", "svrha uplate", "svrha"]) ?? "";
  const date = parseDate(pick(f, ["datum valute", "datum izvrsenja", "datum"])) ?? e.receivedAt;
  const staff = ctx.staff.find((s) => sameName(s.name, to));
  const cat = categorise(e, `${to} ${svrha}`, "", ctx, "odliv") ?? (staff ? { category: "plate" as Category, why: "Primalac je zaposleni" } : undefined);
  const category = cat?.category ?? "ostalo";
  return {
    kind: "transakcija", note: cat ? `Plaćanje razvrstano kao ${CATEGORIES[category].label.toLowerCase()}.` : "Plaćanje bez prepoznate kategorije, proverite.",
    drafts: [{
      direction: "odliv", amountPara: amount, date, state: "placeno", category, counterparty: staff?.name ?? (titleCase(to) || "Nepoznat primalac"), description: svrha || e.subject,
      reference: pick(f, ["poziv na broj", "poziv na broj odobrenja"]), staffId: staff?.id, period: category === "plate" || category === "porezi" ? detectPeriod(svrha, date) : undefined,
      confidence: cat ? 92 : 45, reasons: [cat?.why ?? "Nijedna poznata reč ni pravilo", ...(staff ? [`Primalac je zaposleni: ${staff.name}`] : [])],
    }],
  };
}

function payroll(e: RawEmail, f: Record<string, string>, ctx: Ctx): Extraction {
  const period = detectPeriod(e.subject, e.receivedAt) ?? detectPeriod(e.body, e.receivedAt);
  const dueAt = parseDate(pick(f, ["datum isplate", "rok za isplatu", "isplata"])) ?? addDays(e.receivedAt, 5);
  const label = period ? periodLabel(period) : "";
  const lines = e.body.split(/\r?\n/);
  const lastAmount = (line: string) => { const all = [...line.matchAll(new RegExp(NUM, "g"))].filter((m) => m[1]!.length > 3 || m[2]); const m = all.at(-1); return m ? toPara(m[1]!, m[2]) : undefined; };
  const drafts: Draft[] = [];
  for (const s of ctx.staff) {
    const line = lines.find((l) => tokens(s.name).every((t) => norm(l).includes(t)));
    const amount = line && lastAmount(line);
    if (amount) drafts.push({ direction: "odliv", amountPara: amount, date: e.receivedAt, state: "ceka", dueAt, category: "plate", counterparty: s.name, description: `Zarada za ${label}`.trim(), staffId: s.id, period, confidence: 90, reasons: ["Red sa imenom zaposlenog u obračunu zarada"] });
  }
  const tax = lines.find((l) => /porez|doprinos/.test(norm(l)) && lastAmount(l));
  if (tax) drafts.push({ direction: "odliv", amountPara: lastAmount(tax)!, date: e.receivedAt, state: "ceka", dueAt, category: "porezi", counterparty: "Poreska uprava", description: `Porezi i doprinosi na zarade za ${label}`.trim(), period, confidence: 88, reasons: ["Red „porezi i doprinosi“ u obračunu zarada"] });
  if (!drafts.length) return { kind: "nebitno", drafts, note: "Obračun zarada bez prepoznatih imena zaposlenih." };
  return { kind: "transakcija", drafts, note: `Obračun zarada: ${drafts.length} stavki za isplatu.` };
}

function bill(e: RawEmail, f: Record<string, string>, ctx: Ctx): Extraction | undefined {
  const all = currencyAmounts(e.body);
  const amount = firstAmount(pick(f, ["ukupno za uplatu", "za uplatu", "ukupno sa pdv-om", "ukupno sa pdv", "iznos za uplatu", "iznos racuna", "ukupno", "iznos"])) ?? (all.length ? Math.max(...all) : undefined);
  if (!amount) return undefined;
  const date = parseDate(pick(f, ["datum izdavanja", "datum fakture", "datum racuna", "datum prometa", "datum"])) ?? e.receivedAt;
  const dueAt = parseDate(pick(f, ["rok placanja", "rok za uplatu", "valuta", "platiti do", "dospeva", "datum valute"]));
  const reference = `${e.subject}\n${e.body}`.match(/(?:faktur[ae]|ra[čc]un|predra[čc]un)\s*(?:br\.?|broj)\s*[:#]?\s*([\w\-\/]+)/i)?.[1];
  const cat = categorise(e, `${e.fromName} ${e.subject}`, e.body, ctx, "odliv");
  const category = cat?.category ?? "ostalo";
  return {
    kind: "transakcija", note: cat ? `Račun dobavljača razvrstan kao ${CATEGORIES[category].label.toLowerCase()}.` : "Račun bez prepoznate kategorije, proverite.",
    drafts: [{ direction: "odliv", amountPara: amount, date, state: "ceka", dueAt, category, counterparty: e.fromName || e.fromAddress, description: e.subject, reference, confidence: cat ? 88 : 45, reasons: [cat?.why ?? "Nijedna poznata reč ni pravilo", ...(dueAt ? [] : ["Rok plaćanja nije pronađen"])] }],
  };
}

export function extract(e: RawEmail, ctx: Ctx): Extraction {
  const n = norm(`${e.subject}\n${e.body}`);
  const f = readFields(e.body);
  const parent = ctx.parents.find((p) => p.email && p.email.toLowerCase() === e.fromAddress.toLowerCase());
  if (parent) {
    const note = /ne dolazi|nece doci|nece dolaziti|necemo doci|bolest|temperatur|prehla|odsut|ostaje kod kuce/.test(n) ? "Roditelj javlja odsustvo deteta."
      : /uplati|platil|uplatnic|potvrd/.test(n) ? "Roditelj javlja uplatu. Transakcija se upisuje kada stigne obaveštenje banke."
      : "Poruka roditelja.";
    return { kind: "poruka", drafts: [], note, parentId: parent.id };
  }
  if (/\bpriliv|uplata na vas racun|odobrenje racuna/.test(n)) return inflow(e, f, ctx);
  if (/\bodliv|zaduzenje racuna|nalog je izvrsen|izvrseno placanje|placanje izvrseno/.test(n)) return outflow(e, f, ctx);
  if (/obracun zarad|platni spisak/.test(n)) return payroll(e, f, ctx);
  if (/faktur|\bracun|predracun|profaktur|uplatnic|opomena pred/.test(n)) { const b = bill(e, f, ctx); if (b) return b; }
  return { kind: "nebitno", drafts: [], note: "U poruci nema transakcije." };
}
