import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}
export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}
export function sum(ns: number[]) {
  return ns.reduce((a, b) => a + b, 0);
}
/** Srpska množina: 1 dete, 2 deteta, 5 dece. */
export function mn(n: number, one: string, few: string, many: string) {
  const d = n % 10, h = n % 100;
  const word = d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  return `${n.toLocaleString("sr-Latn-RS")} ${word}`;
}
export const fullName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`;
