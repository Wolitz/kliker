import { differenceInCalendarDays } from "date-fns";
import type { Tone } from "@/lib/categories";
import { mn } from "@/lib/utils";

/** Jedno mesto koje odlučuje kako se čita rok: kasni, uskoro ili ima vremena. */
export function due(d: Date, ref: Date): { days: number; label: string; tone: Tone } {
  const days = differenceInCalendarDays(d, ref);
  const n = (x: number) => mn(x, "dan", "dana", "dana");
  if (days < 0) return { days, label: `Kasni ${n(-days)}`, tone: "bad" };
  if (days === 0) return { days, label: "Rok je danas", tone: "warn" };
  if (days === 1) return { days, label: "Rok je sutra", tone: "warn" };
  if (days <= 5) return { days, label: `Za ${n(days)}`, tone: "warn" };
  return { days, label: `Za ${n(days)}`, tone: "neutral" };
}
