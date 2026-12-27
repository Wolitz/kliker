export type SP = Promise<Record<string, string | string[] | undefined>>;
export async function params(sp: SP) {
  const raw = await sp;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) if (typeof v === "string" && v) out[k] = v;
  return out;
}
/** Build a link to the same page with some filters swapped. */
export function link(base: string, current: Record<string, string>, change: Record<string, string | undefined>, reset = false) {
  const next = reset ? {} : { ...current };
  for (const [k, v] of Object.entries(change)) { if (v == null) delete next[k]; else next[k] = v; }
  const qs = new URLSearchParams(next).toString();
  return qs ? `${base}?${qs}` : base;
}
