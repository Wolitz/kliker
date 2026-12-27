"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Baby, Mail, Search, Users } from "lucide-react";
import { searchAction, type Hit } from "@/app/actions/search";
import { cn } from "@/lib/utils";

const hitIcon = { dete: Baby, roditelj: Users, transakcija: ArrowLeftRight, poruka: Mail } as const;

export function SearchBox({ autoFocus }: { autoFocus?: boolean } = {}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [idx, setIdx] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); setBusy(false); return; }
    setBusy(true);
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      const r = await searchAction(q).catch(() => []);
      if (mine === seq.current) { setHits(r); setIdx(0); setBusy(false); }
    }, 140);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, []);

  const total = Math.max(1, hits.length);
  const go = (i: number) => {
    setOpen(false);
    if (hits[i]) router.push(hits[i]!.href);
    setQ("");
  };

  return (
    <div ref={box} className="relative w-full sm:max-w-[420px]">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input
        id={autoFocus ? "mobile-search" : "global-search"} role="combobox" aria-expanded={open} aria-controls={autoFocus ? "mobile-search-list" : "global-search-list"} aria-label="Pretraga dece, roditelja, transakcija i poruka"
        autoFocus={autoFocus} value={q} placeholder="Pretraži decu, roditelje, uplate" autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => (i + 1) % total); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => (i - 1 + total) % total); }
          else if (e.key === "Enter" && q.trim()) { e.preventDefault(); go(idx); }
          else if (e.key === "Escape") { setOpen(false); (e.target as HTMLInputElement).blur(); }
        }}
        className="glass h-11 w-full rounded-[13px] pl-10 pr-10 text-[16px] sm:h-10 sm:text-[13.5px] placeholder:text-faint focus:border-line-strong focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-accent-soft"
      />
      <kbd className="pointer-events-none absolute hidden sm:block right-3 top-1/2 -translate-y-1/2 rounded-md border border-line px-1.5 text-[11px] text-faint">/</kbd>
      {open && q.trim().length >= 2 && (
        <ul id={autoFocus ? "mobile-search-list" : "global-search-list"} role="listbox" className="glass-pop absolute left-0 right-0 top-12 z-40 max-h-[60vh] overflow-y-auto rounded-[18px] p-1.5">
          {hits.map((h, i) => {
            const Icon = hitIcon[h.kind];
            return (
              <li key={h.kind + h.id} role="option" aria-selected={i === idx}>
                <button onMouseEnter={() => setIdx(i)} onClick={() => go(i)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left", i === idx && "bg-sunken")}>
                  <Icon className="size-4 shrink-0 text-faint" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px]">{h.title}</span><span className="block truncate text-[12px] text-muted">{h.sub}</span></span>
                  <span className="text-[11px] text-faint">{h.kind}</span>
                </button>
              </li>
            );
          })}
          {!hits.length && <li className="px-3 py-2 text-[13px] text-muted">{busy ? "Tražim…" : "Nema ničega pod tim imenom."}</li>}
        </ul>
      )}
    </div>
  );
}
