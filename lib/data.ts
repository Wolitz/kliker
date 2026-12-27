import { db } from "@/lib/db";
import { feeState, paymentsWhere } from "@/lib/fees";
import { periodLabel } from "@/lib/format";
import { money } from "@/lib/format";
import { fullName } from "@/lib/utils";

const feeInclude = { payments: paymentsWhere, child: { include: { group: true, guardians: { where: { deletedAt: null }, include: { parent: true } } } } } as const;

/** Zaduženja sa izračunatim stanjem. Plaćeno se uvek računa iz povezanih uplata. */
export async function feesWithState(where: object, ref: Date) {
  const fees = await db.fee.findMany({ where: { deletedAt: null, child: { deletedAt: null }, ...where }, include: feeInclude, orderBy: [{ period: "desc" }, { child: { firstName: "asc" } }] });
  return fees.map((f) => {
    const payer = f.child.guardians.find((g) => g.primary)?.parent ?? f.child.guardians[0]?.parent ?? null;
    return { ...f, st: feeState(f, ref), payer };
  });
}
export type FeeRow = Awaited<ReturnType<typeof feesWithState>>[number];

/** Dužnici: sva dospela, a neplaćena zaduženja, sabrana po detetu. */
export function debtors(fees: FeeRow[]) {
  const by = new Map<string, { child: FeeRow["child"]; payer: FeeRow["payer"]; left: number; fees: FeeRow[] }>();
  for (const f of fees) {
    if (f.st.key !== "kasni") continue;
    const d = by.get(f.childId) ?? { child: f.child, payer: f.payer, left: 0, fees: [] };
    d.left += f.st.left; d.fees.push(f);
    by.set(f.childId, d);
  }
  return [...by.values()].sort((a, b) => b.left - a.left);
}

/** Gotova opomena za program za poštu. Vraća null ako roditelj nema adresu. */
export function reminderLink(d: { child: { firstName: string; lastName: string; paymentRef: string }; payer: { email: string | null } | null; left: number; fees: { period: string }[] }, k: { name: string; bankAccount: string; ownerName: string }) {
  if (!d.payer?.email) return null;
  const months = d.fees.map((f) => periodLabel(f.period)).reverse().join(", ");
  const body = `Poštovani,\n\nprema našoj evidenciji, boravak za ${fullName(d.child)} za ${months} još nije izmiren. Preostali iznos je ${money(d.left)}.\n\nUplatu možete izvršiti na račun ${k.bankAccount}, poziv na broj ${d.child.paymentRef}.\n\nAko ste uplatu već izvršili, zanemarite ovu poruku ili nam pošaljite potvrdu.\n\nSrdačan pozdrav,\n${k.ownerName}\n${k.name}`;
  return `mailto:${d.payer.email}?subject=${encodeURIComponent(`Podsetnik za uplatu: ${fullName(d.child)}`)}&body=${encodeURIComponent(body)}`;
}
