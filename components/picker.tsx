"use client";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { inputCls } from "@/components/ui/basics";

/** A small searchable select for long lists (customers). Arrow keys, Enter, Escape. */
export function Picker({ id, value, onChange, options, placeholder }: {
  id?: string; value: string; onChange: (v: string) => void; options: { value: string; label: string; sub?: string }[]; placeholder?: string;
}) {
  const selected = options.find((o) => o.value === value);
  const [q, setQ] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const list = useMemo(() => {
    const t = (q ?? "").toLowerCase();
    return options.filter((o) => !t || o.label.toLowerCase().includes(t) || o.sub?.toLowerCase().includes(t)).slice(0, 7);
  }, [q, options]);
  const pick = (v: string) => { onChange(v); setQ(null); };

  return (
    <div className="relative">
      <input ref={ref} id={id} role="combobox" aria-expanded={q !== null} aria-controls={`${id}-list`} autoComplete="off" className={inputCls}
        placeholder={placeholder ?? "Start typing a name"} value={q ?? selected?.label ?? ""}
        onFocus={(e) => { setQ(""); setIdx(0); e.target.select(); }} onBlur={() => setTimeout(() => setQ(null), 120)}
        onChange={(e) => { setQ(e.target.value); setIdx(0); if (!e.target.value) onChange(""); }}
        onKeyDown={(e) => {
          if (q === null) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, list.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
          else if (e.key === "Enter" && list[idx]) { e.preventDefault(); pick(list[idx]!.value); ref.current?.blur(); }
          else if (e.key === "Escape") { e.stopPropagation(); setQ(null); ref.current?.blur(); }
        }} />
      {q !== null && (
        <ul id={`${id}-list`} role="listbox" className="glass-pop absolute left-0 right-0 top-11 z-10 max-h-64 overflow-y-auto rounded-[14px] p-1">
          {list.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(o.value); ref.current?.blur(); }} onMouseEnter={() => setIdx(i)}
                className={cn("flex w-full items-baseline justify-between gap-3 rounded-[10px] px-3 py-1.5 text-left text-[13.5px]", i === idx && "bg-sunken")}>
                <span className="truncate">{o.label}</span>{o.sub ? <span className="shrink-0 text-[12px] text-faint">{o.sub}</span> : null}
              </button>
            </li>
          ))}
          {!list.length && <li className="px-3 py-2 text-[13px] text-muted">No match.</li>}
        </ul>
      )}
    </div>
  );
}
