import { addMonths, format } from "date-fns";
import type { Tone } from "@/lib/categories";
import { sum } from "@/lib/utils";

/** Cena boravka posle popusta. */
export const netFee = (c: { feePara: number; discountPct: number }) => Math.round((c.feePara * (100 - c.discountPct)) / 100 / 100) * 100;

type FeeLike = { amountPara: number; dueAt: Date; payments: { amountPara: number; state: string; deletedAt: Date | null }[] };
/** Stanje zaduženja se uvek računa iz uplata, nikad se ne upisuje ručno. */
export function feeState(f: FeeLike, ref: Date) {
  const paid = sum(f.payments.filter((p) => !p.deletedAt && p.state === "placeno").map((p) => p.amountPara));
  const left = Math.max(0, f.amountPara - paid);
  const key = left === 0 ? "placeno" : ref > f.dueAt ? "kasni" : paid > 0 ? "delimicno" : "ceka";
  return { paid, left, key, over: Math.max(0, paid - f.amountPara) };
}
export const FEE_STATE: Record<string, { label: string; tone: Tone }> = {
  placeno: { label: "Plaćeno", tone: "good" }, delimicno: { label: "Delimično", tone: "warn" }, ceka: { label: "Čeka uplatu", tone: "info" }, kasni: { label: "Kasni", tone: "bad" },
};
export const paymentsWhere = { where: { deletedAt: null }, select: { amountPara: true, state: true, deletedAt: true, date: true } } as const;

/** Poslednjih n meseci kao "2026-12", najnoviji prvi. */
export function recentPeriods(ref: Date, n: number) {
  return Array.from({ length: n }, (_, i) => format(addMonths(ref, -i), "yyyy-MM"));
}
export function periodRange(p: string) {
  const [y, m] = p.split("-").map(Number);
  return { from: new Date(y!, m! - 1, 1), to: new Date(y!, m!, 1) };
}
