import type { Metadata } from "next";
import { History } from "lucide-react";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { Badge, EmptyState, PageHeader, Panel } from "@/components/ui/basics";
import { UndoButton } from "@/components/undo-button";

export const metadata: Metadata = { title: "Dnevnik izmena" };
const WHO: Record<string, string> = { direktor: "Vi", posta: "Čitač pošte", sistem: "Kliker" };

export default async function Dnevnik() {
  const items = await db.activity.findMany({ orderBy: { at: "desc" }, take: 150 });
  return (
    <>
      <PageHeader title="Dnevnik izmena" subtitle="Sve što ste Vi ili čitač pošte uradili. Skoro sve može da se poništi." />
      {items.length ? (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-line">
            {items.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3 md:px-6">
                <span className="min-w-0 flex-1"><span className={`block text-[13.5px] ${a.undoneAt ? "text-muted line-through" : ""}`}>{a.summary}</span><span className="block text-[12px] text-muted">{WHO[a.actorType] ?? a.actorName} · {dateTime(a.at)}</span></span>
                {a.undoneAt ? <Badge tone="muted">Poništeno</Badge> : a.undo ? <UndoButton activityId={a.id} label={a.summary} /> : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : <Panel><EmptyState icon={<History />} title="Dnevnik je prazan" /></Panel>}
    </>
  );
}
