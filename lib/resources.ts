import { format } from "date-fns";
import { CATEGORY_KEYS, CATEGORY_LABELS, COLOURS, RELATION, ROLE } from "@/lib/categories";

// Opis polja za svaku vrstu zapisa. Jedan obrazac (components/record-form.tsx) i jedan par
// serverskih akcija (app/actions/records.ts) rade za sve njih.
export type FieldType = "text" | "textarea" | "number" | "money" | "date" | "select" | "bool" | "child" | "parent" | "staff" | "group" | "email" | "tel";
export type Field = {
  name: string; label: string; type: FieldType; required?: boolean; options?: readonly string[]; labels?: Record<string, string>;
  half?: boolean; help?: string; placeholder?: string; createOnly?: boolean; virtual?: boolean;
};
/** nov = naslov obrasca za novi zapis, izmena = za postojeći, sta = imenica u dnevniku ("dete „Luka Petrović“"). */
export type Resource = { key: string; model: string; nov: string; izmena: string; sta: string; title: (row: Record<string, unknown>) => string; softDelete?: boolean; fields: Field[] };

const r = (x: Resource) => x;
const s = (v: unknown) => String(v ?? "");
const COLOUR_NAMES = Object.fromEntries(COLOURS.map((c, i) => [c, ["Narandžasta", "Plava", "Zelena", "Žuta", "Roze", "Ljubičasta", "Koralna", "Tirkizna"][i]!]));

export const resources = {
  child: r({ key: "child", model: "child", nov: "Novo dete", izmena: "Izmena podataka o detetu", sta: "dete", title: (x) => `${s(x.firstName)} ${s(x.lastName)}`, softDelete: true, fields: [
    { name: "firstName", label: "Ime", type: "text", required: true, half: true },
    { name: "lastName", label: "Prezime", type: "text", required: true, half: true },
    { name: "birthDate", label: "Datum rođenja", type: "date", required: true, half: true },
    { name: "gender", label: "Pol", type: "select", options: ["m", "z"], labels: { m: "Dečak", z: "Devojčica" }, required: true, half: true },
    { name: "groupId", label: "Grupa", type: "group", half: true },
    { name: "status", label: "Status", type: "select", options: ["upisan", "lista_cekanja", "ispisan"], labels: { upisan: "Upisan", lista_cekanja: "Lista čekanja", ispisan: "Ispisan" }, required: true, half: true },
    { name: "enrolledAt", label: "Datum upisa", type: "date", required: true, half: true },
    { name: "paymentRef", label: "Poziv na broj", type: "text", half: true, help: "Ostavite prazno i dodeliće se sam." },
    { name: "feePara", label: "Mesečna cena", type: "money", half: true, help: "Prazno = redovna cena vrtića." },
    { name: "discountPct", label: "Popust (%)", type: "number", half: true },
    { name: "allergies", label: "Alergije", type: "text", placeholder: "npr. kikiriki, gluten" },
    { name: "medicalNotes", label: "Zdravstvene napomene", type: "textarea" },
    { name: "notes", label: "Beleške", type: "textarea" },
  ] }),
  parent: r({ key: "parent", model: "parent", nov: "Novi roditelj", izmena: "Izmena podataka o roditelju", sta: "roditelj", title: (x) => s(x.name), softDelete: true, fields: [
    { name: "name", label: "Ime i prezime", type: "text", required: true },
    { name: "phone", label: "Telefon", type: "tel", half: true },
    { name: "email", label: "E-pošta", type: "email", half: true, help: "Po ovoj adresi se prepoznaju poruke roditelja." },
    { name: "address", label: "Adresa", type: "text" },
    { name: "employer", label: "Zaposlenje", type: "text", half: true },
    { name: "childId", label: "Dete", type: "child", half: true, createOnly: true, virtual: true },
    { name: "relation", label: "Srodstvo", type: "select", options: Object.keys(RELATION), labels: RELATION, half: true, createOnly: true, virtual: true },
    { name: "notes", label: "Beleške", type: "textarea" },
  ] }),
  guardian: r({ key: "guardian", model: "guardian", nov: "Poveži roditelja sa detetom", izmena: "Izmena veze roditelja i deteta", sta: "veza roditelja i deteta", title: () => "", softDelete: true, fields: [
    { name: "childId", label: "Dete", type: "child", required: true },
    { name: "parentId", label: "Roditelj", type: "parent", required: true },
    { name: "relation", label: "Srodstvo", type: "select", options: Object.keys(RELATION), labels: RELATION, required: true, half: true },
    { name: "primary", label: "Plaća vrtić", type: "bool", half: true },
    { name: "canPickUp", label: "Može da preuzme dete", type: "bool", half: true },
  ] }),
  staff: r({ key: "staff", model: "staff", nov: "Novi zaposleni", izmena: "Izmena podataka o zaposlenom", sta: "zaposleni", title: (x) => s(x.name), softDelete: true, fields: [
    { name: "name", label: "Ime i prezime", type: "text", required: true, half: true },
    { name: "role", label: "Radno mesto", type: "select", options: Object.keys(ROLE), labels: ROLE, required: true, half: true },
    { name: "groupId", label: "Grupa", type: "group", half: true },
    { name: "salaryPara", label: "Neto zarada", type: "money", required: true, half: true },
    { name: "phone", label: "Telefon", type: "tel", required: true, half: true },
    { name: "email", label: "E-pošta", type: "email", half: true },
    { name: "bankAccount", label: "Tekući račun", type: "text", half: true },
    { name: "startedAt", label: "Radi od", type: "date", required: true, half: true },
    { name: "colour", label: "Boja", type: "select", options: COLOURS, labels: COLOUR_NAMES, half: true },
    { name: "active", label: "Aktivan", type: "bool", half: true },
  ] }),
  group: r({ key: "group", model: "group", nov: "Nova grupa", izmena: "Izmena grupe", sta: "grupa", title: (x) => s(x.name), softDelete: true, fields: [
    { name: "name", label: "Naziv", type: "text", required: true, half: true },
    { name: "room", label: "Soba", type: "text", half: true },
    { name: "ageFrom", label: "Uzrast od (god.)", type: "number", required: true, half: true },
    { name: "ageTo", label: "Uzrast do (god.)", type: "number", required: true, half: true },
    { name: "capacity", label: "Broj mesta", type: "number", required: true, half: true },
    { name: "colour", label: "Boja", type: "select", options: COLOURS, labels: COLOUR_NAMES, required: true, half: true },
  ] }),
  transaction: r({ key: "transaction", model: "transaction", nov: "Nova transakcija", izmena: "Izmena transakcije", sta: "transakcija", title: (x) => s(x.counterparty), softDelete: true, fields: [
    { name: "direction", label: "Vrsta", type: "select", options: ["priliv", "odliv"], labels: { priliv: "Priliv (stiglo)", odliv: "Odliv (plaćeno ili za plaćanje)" }, required: true, half: true },
    { name: "category", label: "Kategorija", type: "select", options: CATEGORY_KEYS, labels: CATEGORY_LABELS, required: true, half: true },
    { name: "amountPara", label: "Iznos", type: "money", required: true, half: true },
    { name: "date", label: "Datum", type: "date", required: true, half: true },
    { name: "counterparty", label: "Ko je platio / kome je plaćeno", type: "text", required: true },
    { name: "description", label: "Opis", type: "text", required: true },
    { name: "state", label: "Stanje", type: "select", options: ["placeno", "ceka"], labels: { placeno: "Plaćeno", ceka: "Čeka plaćanje" }, required: true, half: true },
    { name: "dueAt", label: "Rok plaćanja", type: "date", half: true },
    { name: "childId", label: "Dete (za uplate roditelja)", type: "child", half: true },
    { name: "staffId", label: "Zaposleni (za plate)", type: "staff", half: true },
    { name: "reference", label: "Poziv na broj / broj fakture", type: "text" },
  ] }),
  fee: r({ key: "fee", model: "fee", nov: "Novo zaduženje", izmena: "Izmena zaduženja", sta: "zaduženje", title: (x) => s(x.period), softDelete: true, fields: [
    { name: "childId", label: "Dete", type: "child", required: true },
    { name: "period", label: "Mesec", type: "text", required: true, half: true, placeholder: "2026-12", help: "Godina i mesec, npr. 2026-12." },
    { name: "amountPara", label: "Iznos", type: "money", required: true, half: true },
    { name: "dueAt", label: "Rok za uplatu", type: "date", required: true, half: true },
    { name: "note", label: "Napomena", type: "text" },
  ] }),
  rule: r({ key: "rule", model: "rule", nov: "Novo pravilo", izmena: "Izmena pravila", sta: "pravilo", title: (x) => s(x.pattern), softDelete: true, fields: [
    { name: "field", label: "Gde se traži", type: "select", options: ["posiljalac", "tekst"], labels: { posiljalac: "Pošiljalac sadrži", tekst: "Bilo gde u poruci piše" }, required: true, half: true },
    { name: "pattern", label: "Reč ili adresa", type: "text", required: true, half: true, placeholder: "npr. pekara" },
    { name: "category", label: "Razvrstaj kao", type: "select", options: CATEGORY_KEYS, labels: CATEGORY_LABELS, required: true },
  ] }),
  kindergarten: r({ key: "kindergarten", model: "kindergarten", nov: "Vrtić", izmena: "Podaci o vrtiću", sta: "podaci o vrtiću", title: (x) => s(x.name), fields: [
    { name: "name", label: "Naziv vrtića", type: "text", required: true, half: true },
    { name: "ownerName", label: "Direktorka", type: "text", required: true, half: true },
    { name: "address", label: "Adresa", type: "text", required: true, half: true },
    { name: "city", label: "Mesto", type: "text", required: true, half: true },
    { name: "pib", label: "PIB", type: "text", required: true, half: true },
    { name: "bankAccount", label: "Tekući račun", type: "text", required: true, half: true },
    { name: "email", label: "E-pošta", type: "email", required: true, half: true },
    { name: "phone", label: "Telefon", type: "tel", required: true, half: true },
    { name: "defaultFeePara", label: "Redovna mesečna cena", type: "money", required: true, half: true },
    { name: "feeDueDay", label: "Rok za uplatu (dan u mesecu)", type: "number", required: true, half: true },
    { name: "siblingDiscount", label: "Popust za drugo dete (%)", type: "number", required: true, half: true },
  ] }),
} satisfies Record<string, Resource>;

export type ResourceKey = keyof typeof resources;
export type FormValues = Record<string, string | boolean>;

/** Zapis iz baze -> tekst za polja obrasca. */
export function toFormValues(res: Resource, record: Record<string, unknown> | null | undefined, defaults: FormValues = {}): FormValues {
  const v: FormValues = {};
  for (const f of res.fields) {
    const raw = record?.[f.name];
    if (f.type === "bool") v[f.name] = raw == null ? (defaults[f.name] ?? true) : Boolean(raw);
    else if (raw == null) v[f.name] = defaults[f.name] ?? "";
    else if (f.type === "money") v[f.name] = (Number(raw) / 100).toFixed(2).replace(/\.00$/, "").replace(".", ",");
    else if (f.type === "date") v[f.name] = format(new Date(raw as string), "yyyy-MM-dd");
    else v[f.name] = String(raw);
  }
  return v;
}
