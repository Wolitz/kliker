import { differenceInCalendarDays, differenceInMonths, differenceInYears, format } from "date-fns";
import { srLatn } from "date-fns/locale";

/** 2400000 para -> "24.000 din". Pare se prikazuju samo kad ih ima. */
export function money(para: number, opts: { para?: boolean; bare?: boolean } = {}) {
  const neg = para < 0;
  const abs = Math.abs(para);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const rest = abs % 100;
  const show = opts.para ?? rest !== 0;
  return `${neg ? "−" : ""}${whole}${show ? "," + String(rest).padStart(2, "0") : ""}${opts.bare ? "" : " din"}`;
}
const f = (d: Date, p: string) => format(d, p, { locale: srLatn });
export const time = (d: Date) => f(d, "HH:mm");
export const dayShort = (d: Date) => f(d, "d. MMM");
export const dateLong = (d: Date) => f(d, "d. M. yyyy.");
export const dateWords = (d: Date) => f(d, "EEEE, d. MMMM");
export const dateTime = (d: Date) => f(d, "d. MMM, HH:mm");

export function when(d: Date, ref: Date) {
  const diff = differenceInCalendarDays(d, ref);
  if (diff === 0) return `Danas ${time(d)}`;
  if (diff === -1) return `Juče ${time(d)}`;
  if (diff === 1) return `Sutra ${time(d)}`;
  return dateTime(d);
}

const MONTHS = ["januar", "februar", "mart", "april", "maj", "jun", "jul", "avgust", "septembar", "oktobar", "novembar", "decembar"];
/** "2026-12" -> "decembar 2026" */
export function periodLabel(p: string, short = false) {
  const [y, m] = p.split("-").map(Number);
  const name = MONTHS[(m ?? 1) - 1] ?? p;
  return short ? name : `${name} ${y}`;
}
export const periodOf = (d: Date) => format(d, "yyyy-MM");
export const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** Uzrast deteta: "3 god. 4 mes." */
export function age(birth: Date, ref: Date) {
  const y = differenceInYears(ref, birth), m = differenceInMonths(ref, birth) % 12;
  return y < 1 ? `${m} mes.` : m ? `${y} god. ${m} mes.` : `${y} god.`;
}
