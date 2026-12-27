"use client";
import { useState } from "react";
import Link from "next/link";
import { RecordForm } from "@/components/record-form";
import { Avatar, Badge, EmptyState, Panel } from "@/components/ui/basics";
import { money } from "@/lib/format";
import type { Tone } from "@/lib/categories";
import type { ResourceKey } from "@/lib/resources";
import { cn } from "@/lib/utils";

export type Cell = string | number | null | undefined | { badge: string; tone?: Tone } | { money: number; tone?: "bad" | "good" | "muted" } | { top: string; sub?: string } | { avatar: string; colour?: string };
export type Column = { label: string; w?: string; align?: "right" };
export type Row = { id: string; href?: string; cells: Cell[] };

const toneCls = { bad: "text-bad", good: "text-good", muted: "text-muted" };
function render(c: Cell, first = false): React.ReactNode {
  if (c == null || c === "") return <span className="text-faint">–</span>;
  if (typeof c === "string" || typeof c === "number") return <span className={cn("truncate", !first && "text-muted")}>{c}</span>;
  if ("badge" in c) return <Badge tone={c.tone}>{c.badge}</Badge>;
  if ("money" in c) return <span className={cn("tabular", c.tone && toneCls[c.tone])}>{money(c.money)}</span>;
  if ("avatar" in c) return <span className="flex min-w-0 items-center gap-2"><Avatar name={c.avatar} colour={c.colour} size={22} /><span className="truncate text-muted">{c.avatar}</span></span>;
  return <span className="min-w-0"><span className="block truncate">{c.top}</span>{c.sub ? <span className="block truncate text-[12px] text-muted">{c.sub}</span> : null}</span>;
}
const plain = (c: Cell): string => (c == null ? "" : typeof c === "string" || typeof c === "number" ? String(c) : "badge" in c ? "" : "money" in c ? "" : "avatar" in c ? c.avatar : c.top);

const arrows = (e: React.KeyboardEvent<HTMLElement>) => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const all = [...document.querySelectorAll<HTMLElement>("[data-row]")];
  all[all.indexOf(e.currentTarget) + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
};

/** The list every simple section uses. Rows are links (or open the edit form); arrow keys move, Enter opens. */
export function RecordList({ columns, rows, empty, edit, footer }: {
  columns: Column[]; rows: Row[]; empty: { title: string; body?: string; icon?: React.ReactNode; action?: React.ReactNode };
  edit?: { resource: ResourceKey; records: Record<string, unknown>[] }; footer?: React.ReactNode;
}) {
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  if (!rows.length) return <Panel><EmptyState {...empty} /></Panel>;
  const template = columns.map((c) => c.w ?? "1fr").join(" ");
  const rowCls = "block w-full px-4 py-3 text-left text-[13.5px] transition-colors hover:bg-sunken focus-visible:bg-sunken md:px-6";

  return (
    <Panel className="overflow-hidden">
      <div className="hidden gap-4 border-b border-line px-6 py-2.5 md:grid" style={{ gridTemplateColumns: template }} aria-hidden>
        {columns.map((c) => <span key={c.label} className={cn("label-quiet", c.align === "right" && "text-right")}>{c.label}</span>)}
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const last = r.cells[r.cells.length - 1];
          const inner = (
            <>
              <span className="hidden items-center gap-4 md:grid" style={{ gridTemplateColumns: template }}>
                {r.cells.map((c, i) => <span key={i} className={cn("flex min-w-0 items-center", columns[i]?.align === "right" && "justify-end")}>{render(c, i === 0)}</span>)}
              </span>
              <span className="flex items-center gap-3 md:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block">{render(r.cells[0], true)}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-muted">{r.cells.slice(1, -1).map(plain).filter(Boolean).join(" · ")}</span>
                </span>
                <span className="shrink-0">{render(last)}</span>
              </span>
            </>
          );
          return (
            <li key={r.id}>
              {r.href ? <Link href={r.href} data-row onKeyDown={arrows} className={rowCls}>{inner}</Link>
                : edit ? <button data-row onKeyDown={arrows} className={rowCls} onClick={() => setEditing(edit.records.find((x) => x.id === r.id) ?? null)}>{inner}</button>
                : <div className={rowCls}>{inner}</div>}
            </li>
          );
        })}
      </ul>
      {footer ? <div className="border-t border-line bg-sunken px-4 py-3 text-[13.5px] md:px-6">{footer}</div> : null}
      {edit ? <RecordForm resource={edit.resource} record={editing} open={Boolean(editing)} onOpenChange={(o) => { if (!o) setEditing(null); }} allowDelete /> : null}
    </Panel>
  );
}
