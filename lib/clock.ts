import { addDays, startOfDay, startOfMonth } from "date-fns";

/** Svako "koliko je sati" ide kroz now(), da se ponašanje može proveriti na jednom mestu. */
export const now = () => new Date();
export function dayRange(d: Date = now()) {
  const from = startOfDay(d);
  return { from, to: addDays(from, 1) };
}
export function monthRange(d: Date = now()) {
  const from = startOfMonth(d);
  return { from, to: startOfMonth(addDays(from, 40)) };
}
