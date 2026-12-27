import { addDays, addMonths, isWeekend, set, subDays, subYears } from "date-fns";
import { db } from "../lib/db";
import { COLOURS } from "../lib/categories";
import { netFee, periodRange, recentPeriods } from "../lib/fees";
import { periodLabel } from "../lib/format";
import { importEmails } from "../lib/mail/process";
import { bankIn, bankOut, invoice, payrollSheet, plain } from "../lib/mail/templates";
import type { RawEmail } from "../lib/mail/types";

// Probni podaci za "Vrtić Maslačak". Sve je izmišljeno.
// Novac ne upisujemo direktno: seed pravi poruke (banka, dobavljači, obračun zarada)
// i pušta ih kroz isti čitač pošte koji radi i u aplikaciji. Tako je seed ujedno i proba čitača.

let seedN = 20261;
const rnd = () => { seedN |= 0; seedN = (seedN + 0x6d2b79f5) | 0; let t = Math.imul(seedN ^ (seedN >>> 15), 1 | seedN); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
const strip = (s: string) => s.toLowerCase().replace(/đ/g, "dj").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const din = (n: number) => n * 100;

const NOW = new Date();
const at = (d: Date, h = int(7, 18), m = int(0, 59)) => { const x = set(d, { hours: h, minutes: m, seconds: 0, milliseconds: 0 }); return x > NOW ? subDays(NOW, 0) : x; };

const BOYS = ["Luka", "Stefan", "Nikola", "Filip", "Vuk", "Ognjen", "Dušan", "Mihajlo", "Lazar", "Pavle", "Andrej", "Uroš", "Relja", "Vasilije", "Matija", "Aleksa", "Bogdan", "Viktor", "Jakov", "Strahinja", "Kosta", "Petar", "Novak", "Vukašin", "Dimitrije", "Teodor"];
const GIRLS = ["Sofija", "Mila", "Dunja", "Sara", "Lena", "Teodora", "Petra", "Jana", "Tara", "Nina", "Una", "Iva", "Hana", "Katarina", "Anđela", "Vera", "Lana", "Emilija", "Nađa", "Staša", "Helena", "Kalina", "Mia", "Zoja", "Irina", "Tea"];
const SURNAMES = ["Petrović", "Nikolić", "Đorđević", "Milošević", "Todorović", "Kostić", "Živković", "Ristić", "Tomić", "Lukić", "Vasić", "Mitrović", "Savić", "Obradović", "Janković", "Mladenović", "Krstić", "Bogdanović", "Vuković", "Lazarević", "Stevanović", "Radovanović", "Milovanović", "Aleksić", "Đukić", "Matić", "Babić", "Grujić", "Antić", "Filipović", "Perić", "Zdravković", "Marinković", "Stanojević", "Jakšić", "Cvetković", "Maksimović", "Tasić", "Veselinović", "Rakić", "Gajić", "Milić", "Urošević", "Trifunović"];
const FATHERS = ["Marko", "Nenad", "Dejan", "Goran", "Milan", "Aleksandar", "Ivan", "Zoran", "Vladimir", "Bojan", "Nemanja", "Miloš", "Darko", "Igor", "Saša", "Dragan", "Branko", "Srđan", "Nebojša", "Predrag", "Željko", "Miroslav"];
const MOTHERS = ["Jelena", "Marija", "Ivana", "Milena", "Dragana", "Tijana", "Maja", "Sanja", "Bojana", "Nataša", "Tamara", "Jovana", "Aleksandra", "Danijela", "Biljana", "Gordana", "Olivera", "Marina", "Kristina", "Svetlana", "Nevena", "Isidora"];
const STREETS = ["Bulevar oslobođenja", "Futoška", "Narodnog fronta", "Cara Dušana", "Balzakova", "Braće Ribnikar", "Maksima Gorkog", "Jevrejska", "Bulevar Evrope", "Radnička", "Šekspirova", "Fruškogorska", "Kisačka", "Temerinska", "Gogoljeva"];
const EMPLOYERS = ["NIS", "Dom zdravlja Novi Sad", "Univerzitet u Novom Sadu", "Levi9", "Schneider Electric", "Erste banka", "OŠ „Jovan Popović“", "samostalna delatnost", "Pošta Srbije", "Vojvođanska banka"];
const ALLERGIES = ["Kikiriki", "Gluten", "Laktoza", "Jaja", "Orašasti plodovi", "Jagode", "Med"];

async function main() {
  for (const m of ["activity", "attendance", "transaction", "fee", "email", "rule", "guardian", "child", "parent", "staff", "group", "kindergarten"] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (db as any)[m].deleteMany();
  }
  await db.kindergarten.create({ data: { name: "Vrtić Maslačak", ownerName: "Vesna Jovanović", ownerFirstName: "Vesna", address: "Bulevar cara Lazara 42", city: "Novi Sad", pib: "109876543", bankAccount: "325-9500700031245-88", email: "vrtic.maslacak@example.com", phone: "021 555 0142" } });

  const groupDefs = [["Bubamare", 1, 3, 12, "Soba 1 (jaslice)"], ["Leptirići", 3, 4, 14, "Soba 2"], ["Pčelice", 4, 5, 14, "Soba 3"], ["Zvezdice", 5, 7, 14, "Soba 4 (predškolci)"]] as const;
  const groups = [];
  for (const [i, g] of groupDefs.entries()) groups.push(await db.group.create({ data: { name: g[0], ageFrom: g[1], ageTo: g[2], capacity: g[3], room: g[4], colour: COLOURS[i]! } }));

  const staffDefs: [string, string, number | null, number][] = [
    ["Vesna Jovanović", "direktor", null, 110000], ["Jelena Marković", "vaspitac", 0, 78000], ["Milica Stojanović", "medicinska_sestra", 0, 76000], ["Ana Kovačević", "vaspitac", 1, 80000],
    ["Ivana Popović", "vaspitac", 2, 80000], ["Tamara Lazić", "vaspitac", 3, 82000], ["Dragana Simić", "vaspitac", 3, 74000], ["Ljiljana Pavlović", "kuvar", null, 68000], ["Snežana Ilić", "spremacica", null, 58000],
  ];
  const staff = [];
  for (const [i, s] of staffDefs.entries()) {
    staff.push(await db.staff.create({ data: { name: s[0], role: s[1], groupId: s[2] == null ? null : groups[s[2]]!.id, salaryPara: din(s[3]), phone: `06${int(0, 5)} ${int(200, 999)} ${int(1000, 9999)}`, email: `${strip(s[0]).replace(" ", ".")}@example.com`, bankAccount: `160-${int(100000, 999999)}-${int(10, 99)}`, startedAt: subYears(NOW, int(1, 9)), colour: COLOURS[i % COLOURS.length]! } }));
  }

  // ── Porodice i deca ──
  const periods = recentPeriods(NOW, 4).reverse(); // najstariji prvi
  const first = periodRange(periods[0]!).from;
  type Kid = { id: string; firstName: string; lastName: string; ref: string; fee: number; from: number; to: number };
  type Family = { i: number; surname: string; payer: { id: string; name: string; address: string }; kids: Kid[]; behaviour: "tacan" | "kasni" | "zaboravan" | "duznik" };
  const families: Family[] = [];
  const SIBLINGS = [1, 8, 14, 21, 29, 36];
  const sizes = [10, 12, 12, 12];
  let childNo = 0;
  const usedNames = new Set<string>();
  const newName = (g: "m" | "z") => { for (;;) { const n = pick(g === "m" ? BOYS : GIRLS); if (!usedNames.has(n) || usedNames.size > 50) { usedNames.add(n); return n; } } };

  for (let i = 0; i < 44; i++) {
    const surname = SURNAMES[i]!;
    const waiting = i >= 40;
    const address = `${pick(STREETS)} ${int(1, 120)}, Novi Sad`;
    const mother = await db.parent.create({ data: { name: `${MOTHERS[i % MOTHERS.length]} ${surname}`, phone: `06${int(0, 6)} ${int(200, 999)} ${int(1000, 9999)}`, email: i % 9 === 4 ? null : `${strip(MOTHERS[i % MOTHERS.length]!)}.${strip(surname)}@example.com`, address, employer: pick(EMPLOYERS) } });
    const father = i % 6 === 2 ? null : await db.parent.create({ data: { name: `${FATHERS[i % FATHERS.length]} ${surname}`, phone: `06${int(0, 6)} ${int(200, 999)} ${int(1000, 9999)}`, email: i % 4 === 1 ? null : `${strip(FATHERS[i % FATHERS.length]!)}.${strip(surname)}@example.com`, address, employer: pick(EMPLOYERS) } });
    const payer = father && i % 3 === 0 ? father : mother;
    const fam: Family = { i, surname, payer: { id: payer.id, name: payer.name, address }, kids: [], behaviour: i % 20 === 7 ? "duznik" : i % 10 === 3 ? "zaboravan" : i % 7 === 5 ? "kasni" : "tacan" };
    const count = SIBLINGS.includes(i) ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const gi = waiting ? int(0, 1) : (() => { let g = (childNo + k * 2) % 4; while (sizes[g]! <= 0) g = (g + 1) % 4; sizes[g]!--; return g; })();
      const group = groups[gi]!;
      const gender = rnd() < 0.5 ? "m" : "z";
      const left = i >= 38 && i < 40, late = i === 34 || i === 35;
      const birth = subDays(subYears(NOW, int(group.ageFrom, group.ageTo - 1)), int(20, 340));
      const feePara = din(gi === 0 ? 34000 : 32000);
      childNo++;
      const child = await db.child.create({
        data: {
          firstName: newName(gender), lastName: surname, birthDate: birth, gender, groupId: waiting ? null : group.id, status: waiting ? "lista_cekanja" : left ? "ispisan" : "upisan",
          enrolledAt: waiting ? NOW : late ? periodRange(periods[2]!).from : subDays(first, int(5, 400)), leftAt: left ? subDays(periodRange(periods[2]!).from, 1) : null,
          feePara, discountPct: k === 1 ? 20 : 0, paymentRef: `500-${String(childNo).padStart(3, "0")}`,
          allergies: childNo % 7 === 3 ? pick(ALLERGIES) : null, medicalNotes: childNo % 19 === 5 ? "Astma, pumpica je u torbi." : null,
          notes: waiting ? "Roditelji žele upis od januara." : null, createdAt: subDays(first, 30),
        },
      });
      await db.guardian.create({ data: { childId: child.id, parentId: mother.id, relation: "majka", primary: payer.id === mother.id } });
      if (father) await db.guardian.create({ data: { childId: child.id, parentId: father.id, relation: "otac", primary: payer.id === father.id } });
      if (!waiting) fam.kids.push({ id: child.id, firstName: child.firstName, lastName: surname, ref: child.paymentRef, fee: netFee(child), from: late ? 2 : 0, to: left ? 1 : 3 });
    }
    if (!waiting) families.push(fam);
  }

  // ── Zaduženja po mesecima ──
  const feeDue = (p: string) => set(periodRange(p).from, { date: 10, hours: 12 });
  for (const fam of families) for (const kid of fam.kids) for (let m = kid.from; m <= kid.to; m++) {
    await db.fee.create({ data: { childId: kid.id, period: periods[m]!, amountPara: kid.fee, dueAt: feeDue(periods[m]!), createdAt: periodRange(periods[m]!).from } });
  }

  // ── Poruke ──
  const mails: RawEmail[] = [];
  let n = 0;
  const id = (p: string) => `seed-${p}-${++n}`;
  const last = periods.length - 1;

  for (const fam of families) {
    for (let m = 0; m <= last; m++) {
      const kids = fam.kids.filter((k) => m >= k.from && m <= k.to);
      if (!kids.length) continue;
      const start = periodRange(periods[m]!).from, month = periodLabel(periods[m]!, true);
      const b = fam.behaviour;
      if (b === "duznik" && m >= last - (fam.i === 7 ? 1 : 0)) continue; // jedna porodica duguje dva meseca
      if (b === "zaboravan" && m === last) continue;
      const day = b === "tacan" ? int(2, 9) : b === "kasni" ? int(12, 24) : int(18, 26);
      const when = at(addDays(start, day - 1));
      if (addDays(start, day - 1) > NOW) continue;
      const half = b === "duznik" && fam.i !== 7 && m === last - 1;
      const pay = (o: { amount: number; purpose: string; ref?: string; payer?: string; upper?: boolean }) =>
        mails.push(bankIn({ id: id("priliv"), at: when, payer: o.payer ?? fam.payer.name, address: o.payer ? undefined : fam.payer.address, amount: o.amount, purpose: o.purpose, ref: o.ref, upper: o.upper ?? fam.i % 4 === 2 }));

      if (fam.i === 1 && kids.length === 2) pay({ amount: kids[0]!.fee + kids[1]!.fee, purpose: `Vrtić za decu, ${month}` });
      else if (fam.i === 10) pay({ amount: kids[0]!.fee, purpose: `vrtic ${kids[0]!.firstName} ${kids[0]!.lastName} ${month}`, payer: "Radojka Vidaković", upper: false });
      else if (fam.i === 17 && m === last - 1) pay({ amount: kids[0]!.fee, purpose: `vrtić ${kids[0]!.firstName}`, payer: "Zorica Lončar", upper: false });
      else for (const k of kids) {
        const named = fam.i === 14 || fam.i === 21;
        pay({ amount: half ? k.fee / 2 : k.fee, purpose: named ? `Boravak za ${month}, ${k.firstName}` : b === "kasni" ? `Vrtić ${month}` : `Boravak deteta ${k.firstName} ${k.lastName}, ${month}`, ref: named || b === "kasni" ? undefined : k.ref });
      }
    }
  }

  // Dobavljači: [naziv, adresa, šta, dani u mesecu, iznos od-do (din), rok u danima]
  const SUP: [string, string, string, number[], [number, number], number][] = [
    ["Pekara Zlatno zrno", "fakture@pekarazlatnozrno.example", "hleb i peciva", [1, 16], [36000, 46000], 10],
    ["Mlekara Pašnjak", "fakture@mlekarapasnjak.example", "mlečni proizvodi", [5], [26000, 31000], 12],
    ["Voćar Promet", "prodaja@vocarpromet.example", "voće i povrće", [3, 18], [21000, 30000], 8],
    ["Mesara Kod Laze", "racuni@mesarakodlaze.example", "meso i mesne prerađevine", [2, 17], [34000, 48000], 8],
    ["Elektrosnabdevanje Novi Sad", "racuni@elektrosnabdevanje.example", "električna energija", [8], [18000, 31000], 15],
    ["JKP Vodovod", "racuni@vodovod.example", "voda i kanalizacija", [9], [5200, 7400], 15],
    ["NetLink", "racun@netlink.example", "internet i telefon", [4], [4800, 4800], 10],
    ["Nekretnine Savić d.o.o.", "office@nekretninesavic.example", "zakup poslovnog prostora", [1], [150000, 150000], 5],
    ["Agencija Bilans", "fakture@agencijabilans.example", "knjigovodstvene usluge", [2], [25000, 25000], 8],
    ["Čisto d.o.o.", "prodaja@cisto.example", "sredstva za higijenu", [6], [9000, 14000], 10],
  ];
  const ONE_OFF: [number, number, string, string, string, number][] = [
    [0, 12, "Didakta Plus", "prodaja@didaktaplus.example", "didaktički materijal i slagalice", 32400],
    [1, 14, "Servis Majstor Mile", "majstor.mile@example.com", "popravka bojlera u kuhinji", 12000],
    [1, 21, "Foto studio Blic", "info@fotostudioblic.example", "fotografisanje dece", 15000],
    [2, 11, "Didakta Plus", "prodaja@didaktaplus.example", "papir, bojice i plastelin", 18600],
    [1, 10, "Gradska toplana", "racuni@gradskatoplana.example", "grejanje", 38000],
    [2, 10, "Gradska toplana", "racuni@gradskatoplana.example", "grejanje", 44500],
    [3, 10, "Gradska toplana", "racuni@gradskatoplana.example", "grejanje", 47200],
  ];
  let invNo = 400;
  const addBill = (m: number, day: number, from: string, address: string, what: string, amount: number, dueIn: number, leaveUnpaid = false) => {
    const issued = addDays(periodRange(periods[m]!).from, day - 1);
    if (issued > NOW) return;
    const no = `${issued.getFullYear()}-${++invNo}`;
    const due = addDays(issued, dueIn);
    mails.push(invoice({ id: id("faktura"), at: at(issued, int(8, 15)), from, address, no, what, items: [[what[0]!.toUpperCase() + what.slice(1), din(amount)]], due }));
    const paidOn = addDays(due, -int(0, 3));
    if (!leaveUnpaid && paidOn <= NOW) mails.push(bankOut({ id: id("odliv"), at: at(paidOn, int(9, 16)), to: from, amount: din(amount), purpose: `Plaćanje po fakturi ${no}` }));
  };
  for (let m = 0; m <= last; m++) for (const [from, address, what, days, [lo, hi], dueIn] of SUP) for (const day of days) addBill(m, day, from, address, what, Math.round(int(lo, hi) / 50) * 50, dueIn);
  for (const [m, day, from, address, what, amount] of ONE_OFF) addBill(m, day, from, address, what, amount, 12, from === "Gradska toplana" && m === 3);

  // Zarade: obračun stiže prvog u mesecu za prethodni mesec, isplata petog.
  const net = staff.map((s) => ({ name: s.name, net: s.salaryPara }));
  const tax = Math.round((net.reduce((a, s) => a + s.net, 0) * 0.48) / 100) * 100;
  for (let m = 0; m <= last; m++) {
    const start = periodRange(periods[m]!).from, worked = recentPeriods(addMonths(start, -1), 1)[0]!;
    const payOn = addDays(start, 4);
    mails.push(payrollSheet({ id: id("zarade"), at: at(start, 9, 12), period: worked, payOn, staff: net, tax }));
    if (payOn > NOW) continue;
    for (const s of net) mails.push(bankOut({ id: id("plata"), at: at(payOn, 10, int(0, 20)), to: s.name, amount: s.net, purpose: `Zarada za ${periodLabel(worked)}` }));
    mails.push(bankOut({ id: id("porez"), at: at(payOn, 10, 30), to: "Poreska uprava", amount: tax, purpose: `Porezi i doprinosi na zarade za ${periodLabel(worked)}` }));
    const sub = addDays(start, 14);
    if (sub <= NOW) mails.push(bankIn({ id: id("subv"), at: at(sub, 11), payer: "Gradska uprava za obrazovanje Novi Sad", amount: din(320000), purpose: `Subvencija za boravak dece za ${periodLabel(periods[m]!)}`, upper: false }));
  }

  // Ostalo što stiže u sanduče: jedan priliv koji nije od roditelja, poruke roditelja, reklame.
  mails.push(bankIn({ id: id("priliv"), at: at(subDays(NOW, 9)), payer: "Kreativni kutak d.o.o.", amount: din(8000), purpose: "Zakup sale za radionicu", upper: false }));
  const withMail = await db.parent.findMany({ where: { email: { not: null }, guardians: { some: { child: { status: "upisan" } } } }, include: { guardians: { include: { child: true } } }, take: 4, orderBy: { name: "asc" } });
  const texts: [string, (c: string) => string][] = [
    ["Odsustvo sledeće nedelje", (c) => `Poštovana,\n\n${c} neće dolaziti od ponedeljka do srede, putujemo kod bake.\n\nPozdrav`],
    ["Uplata za vrtić", () => "Dobar dan,\n\njutros sam uplatila vrtić za ovaj mesec, potvrda je u prilogu.\n\nSrdačan pozdrav"],
    ["Pitanje za popust", () => "Poštovana,\n\nod januara bismo upisali i mlađe dete. Da li važi popust za drugo dete i koliko iznosi?\n\nHvala unapred"],
    ["Ko dolazi po dete", (c) => `Dobar dan,\n\nsutra će po ${c} doći deka, ja sam na putu.\n\nPozdrav`],
  ];
  withMail.forEach((p, i) => mails.push(plain({ id: id("roditelj"), at: at(subDays(NOW, 2 + i * 6)), fromName: p.name, fromAddress: p.email!, subject: texts[i]![0], body: `${texts[i]![1](p.guardians[0]!.child.firstName)},\n${p.name}` })));
  mails.push(plain({ id: id("reklama"), at: at(subDays(NOW, 20)), fromName: "Didakta Plus", fromAddress: "novosti@didaktaplus.example", subject: "Novi katalog za 2027.", body: "Poštovani,\n\nstigao je novi katalog didaktičkih sredstava. Pogledajte ga na našem sajtu.\n\nAko ne želite da primate ove poruke, odjavite se." }));
  mails.push(plain({ id: id("reklama"), at: at(subDays(NOW, 44)), fromName: "Seminari za vaspitače", fromAddress: "info@seminari.example", subject: "Akreditovani seminar: igra kao metod učenja", body: "Poštovani,\n\npozivamo Vas na akreditovani seminar. Prijave su otvorene do kraja meseca." }));

  const { results } = await importEmails(mails.filter((m) => m.receivedAt <= NOW), "demo");
  await db.kindergarten.updateMany({ data: { lastMailCheckAt: subDays(NOW, 1) } });

  // ── Prisustvo za poslednjih mesec dana (radni dani) ──
  const enrolled = await db.child.findMany({ where: { status: "upisan" }, select: { id: true } });
  for (let d = 0; d < 30; d++) {
    const day = set(subDays(NOW, d), { hours: 12, minutes: 0, seconds: 0, milliseconds: 0 });
    if (isWeekend(day)) continue;
    await db.attendance.createMany({ data: enrolled.map((c) => { const r = rnd(); return { childId: c.id, date: day, status: r < 0.87 ? "prisutan" : r < 0.93 ? "bolestan" : "odsutan" }; }) });
  }

  // ── Dnevnik: po jedan unos za svaki mesec uvoza ──
  for (const p of periods) {
    const { from, to } = periodRange(p);
    const mine = mails.filter((m) => m.receivedAt >= from && m.receivedAt < to && m.receivedAt <= NOW).length;
    if (mine) await db.activity.create({ data: { at: to > NOW ? subDays(NOW, 1) : subDays(to, 1), actorType: "posta", actorName: "Čitač pošte", verb: "mail.imported", summary: `Pročitano ${mine} poruka za ${periodLabel(p)}` } });
  }

  const review = results.filter((r) => r.status === "za_proveru").length;
  console.table({
    deca: await db.child.count(), roditelji: await db.parent.count(), zaposleni: staff.length, poruke: await db.email.count(), "za proveru": review,
    transakcije: await db.transaction.count(), zaduzenja: await db.fee.count(), "racuni koji cekaju": await db.transaction.count({ where: { state: "ceka" } }),
    "neplacena zaduzenja": (await db.fee.findMany({ include: { payments: true } })).filter((f) => f.payments.reduce((a, x) => a + x.amountPara, 0) < f.amountPara).length,
  });
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
