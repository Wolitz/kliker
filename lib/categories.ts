export type Tone = "neutral" | "accent" | "good" | "warn" | "bad" | "info" | "muted";

/** Kategorije u koje se razvrstava svaka transakcija. Redosled je i redosled prikaza. */
export const CATEGORIES = {
  skolarina: { label: "Uplate roditelja", dir: "priliv", colour: "#5f9e6e" },
  subvencije: { label: "Subvencije i donacije", dir: "priliv", colour: "#6b9bb8" },
  ostali_prihodi: { label: "Ostali prihodi", dir: "priliv", colour: "#9a9287" },
  hrana: { label: "Hrana", dir: "odliv", colour: "#d98a4e" },
  plate: { label: "Plate", dir: "odliv", colour: "#b0704a" },
  porezi: { label: "Porezi i doprinosi", dir: "odliv", colour: "#8c6f9c" },
  rezije: { label: "Režije", dir: "odliv", colour: "#c9a545" },
  kirija: { label: "Zakup prostora", dir: "odliv", colour: "#7d8fb3" },
  materijal: { label: "Didaktički i potrošni materijal", dir: "odliv", colour: "#6fae9f" },
  higijena: { label: "Higijena", dir: "odliv", colour: "#89b4c9" },
  odrzavanje: { label: "Održavanje i popravke", dir: "odliv", colour: "#a98c6b" },
  usluge: { label: "Knjigovodstvo i usluge", dir: "odliv", colour: "#b58aa0" },
  ostalo: { label: "Ostali troškovi", dir: "odliv", colour: "#9a9287" },
} as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];
export const catLabel = (c: string) => CATEGORIES[c as Category]?.label ?? c;
export const catColour = (c: string) => CATEGORIES[c as Category]?.colour ?? "#9a9287";
export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, CATEGORIES[k].label]));

export const ROLE: Record<string, string> = { direktor: "Direktorka", vaspitac: "Vaspitač", medicinska_sestra: "Medicinska sestra", kuvar: "Kuvar", spremacica: "Spremačica", administracija: "Administracija" };
export const RELATION: Record<string, string> = { majka: "Majka", otac: "Otac", staratelj: "Staratelj", baka: "Baka", deka: "Deka" };
export const CHILD_STATUS: Record<string, { label: string; tone: Tone }> = {
  upisan: { label: "Upisan", tone: "good" }, lista_cekanja: { label: "Lista čekanja", tone: "info" }, ispisan: { label: "Ispisan", tone: "muted" },
};
export const EMAIL_STATUS: Record<string, { label: string; tone: Tone }> = {
  nova: { label: "Nova", tone: "accent" }, obradjena: { label: "Obrađena", tone: "good" }, za_proveru: { label: "Za proveru", tone: "warn" }, ignorisana: { label: "Bez transakcije", tone: "muted" },
};
export const EMAIL_KIND: Record<string, string> = { nova: "Nova", transakcija: "Transakcija", poruka: "Poruka roditelja", nebitno: "Nebitno" };
export const ATTENDANCE: Record<string, { label: string; tone: Tone }> = {
  prisutan: { label: "Prisutan", tone: "good" }, odsutan: { label: "Odsutan", tone: "muted" }, bolestan: { label: "Bolestan", tone: "warn" },
};
export const COLOURS = ["#e8a06a", "#9bbdd2", "#94c48e", "#e3bb68", "#d4a0c0", "#b4a7e0", "#e59a8f", "#8fcfc4"];
