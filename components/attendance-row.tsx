"use client";
import { useOptimistic, useTransition } from "react";
import { setAttendance } from "@/app/actions/fees";
import { cn } from "@/lib/utils";

const OPTS = [["prisutan", "Tu je", "bg-good-soft text-good border-transparent"], ["bolestan", "Bolestan", "bg-warn-soft text-warn border-transparent"], ["odsutan", "Odsutan", "bg-sunken text-fg border-line-strong"]] as const;

/** Tri dugmeta po detetu. Dodir upisuje, drugi dodir na isto dugme briše oznaku. */
export function AttendanceRow({ childId, name, day, status, allergies }: { childId: string; name: string; day: string; status: string | null; allergies: string | null }) {
  const [shown, setShown] = useOptimistic(status);
  const [, start] = useTransition();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 md:px-6">
      <span className="min-w-0 flex-1 basis-40 text-[13.5px]"><span className="truncate">{name}</span>{allergies ? <span className="ml-2 rounded-full bg-warn-soft px-2 py-0.5 text-[11.5px] text-warn">Alergija: {allergies}</span> : null}</span>
      <span role="group" aria-label={`Prisustvo: ${name}`} className="flex w-full gap-1.5 sm:w-auto">
        {OPTS.map(([v, label, on]) => (
          <button key={v} type="button" aria-pressed={shown === v}
            onClick={() => start(async () => { const next = shown === v ? null : v; setShown(next); await setAttendance(childId, day, next); })}
            className={cn("h-10 flex-1 rounded-full border px-3 text-[13px] transition-colors sm:h-8 sm:flex-none sm:text-[12.5px]", shown === v ? `${on} font-medium` : "border-line text-muted hover:border-line-strong hover:text-fg")}>
            {label}
          </button>
        ))}
      </span>
    </li>
  );
}
