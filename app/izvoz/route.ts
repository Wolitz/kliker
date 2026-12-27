import { format } from "date-fns";
import { db } from "@/lib/db";
import { catLabel } from "@/lib/categories";
import { periodRange } from "@/lib/fees";
import { fullName } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** CSV za knjigovođu: tačka-zarez i decimalni zarez, da se u Excelu otvori bez podešavanja. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const p = sp.get("p") ?? "sve", k = sp.get("k"), v = sp.get("v");
  const range = /^20\d{2}-\d{2}$/.test(p) ? { date: { gte: periodRange(p).from, lt: periodRange(p).to } } : {};
  const rows = await db.transaction.findMany({ where: { deletedAt: null, ...range, ...(k ? { category: k } : {}), ...(v ? { direction: v } : {}) }, include: { child: true }, orderBy: { date: "asc" } });
  // Ćelija koja počinje sa = + - @ dobija apostrof, da je Excel ne izvrši kao formulu.
  const cell = (s: unknown) => { let x = String(s ?? ""); if (/^[=+\-@\t\r]/.test(x)) x = `'${x}`; return /[";\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
  const lines = [["Datum", "Vrsta", "Kategorija", "Ko / kome", "Opis", "Dete", "Poziv na broj", "Iznos (RSD)", "Stanje", "Izvor"],
    ...rows.map((t) => [format(t.date, "dd.MM.yyyy"), t.direction === "priliv" ? "Priliv" : "Odliv", catLabel(t.category), t.counterparty, t.description, t.child ? fullName(t.child) : "", t.reference ?? "",
      ((t.direction === "priliv" ? 1 : -1) * t.amountPara / 100).toFixed(2).replace(".", ","), t.state === "placeno" ? "Plaćeno" : "Čeka plaćanje", t.source === "rucno" ? "Ručno" : "Pošta"])];
  // Iznos je broj, pa ga ne provlačimo kroz zaštitu od formula (minus je tu ispravan).
  const csv = "\uFEFF" + lines.map((l, i) => l.map((c, j) => (i > 0 && j === 7 ? c : cell(c))).join(";")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="transakcije-${p}.csv"` } });
}
