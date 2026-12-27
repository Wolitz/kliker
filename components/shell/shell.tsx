"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu } from "lucide-react";
import { Modal } from "@/components/ui/overlays";
import { MailCheckButton } from "@/components/mail-check-button";
import { cn } from "@/lib/utils";
import { ShellContext, type Lookups, type ShellCtx } from "./context";
import { Sidebar } from "./sidebar";
import { SearchBox } from "./search-box";
import { LogoMark } from "./logo";
import { GO_KEYS, NAV } from "./nav";

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function Shell({ children, lookups, kindergarten, badges }: { children: React.ReactNode; lookups: Lookups; kindergarten: ShellCtx["kindergarten"]; badges: Record<string, number> }) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [help, setHelp] = useState(false);
  const gAt = useRef(0);

  useEffect(() => { setCollapsed(localStorage.getItem("kliker.sidebar") === "1"); }, []);
  useEffect(() => { setDrawer(false); }, [pathname]);
  const toggleSidebar = () => setCollapsed((c) => { localStorage.setItem("kliker.sidebar", c ? "0" : "1"); return !c; });

  // Tastatura: "/" za pretragu, "g" pa slovo za odeljak, strelice kroz listu, "?" za spisak prečica.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (Date.now() - gAt.current < 1200 && GO_KEYS[k]) { e.preventDefault(); gAt.current = 0; router.push(GO_KEYS[k]!); return; }
      if (k === "g") { gAt.current = Date.now(); return; }
      if (k === "/") { e.preventDefault(); document.getElementById("global-search")?.focus(); }
      else if (k === "?") setHelp(true);
      else if ((k === "arrowdown" || k === "arrowup") && !(document.activeElement as HTMLElement | null)?.dataset.row) {
        const first = document.querySelector<HTMLElement>("[data-row]");
        if (first) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const ctx = useMemo<ShellCtx>(() => ({ lookups, kindergarten }), [lookups, kindergarten]);

  return (
    <ShellContext.Provider value={ctx}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-fg">Preskoči na sadržaj</a>
      <aside className={cn("fixed inset-y-3 left-3 z-30 hidden transition-[width] duration-200 lg:block", collapsed ? "w-[68px]" : "w-[248px]")}>
        <Sidebar collapsed={collapsed} onToggle={toggleSidebar} badges={badges} />
      </aside>
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-[var(--overlay)] backdrop-blur-[3px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="fixed inset-y-2 left-2 z-50 w-[272px] lg:hidden" initial={{ x: "-105%" }} animate={{ x: 0 }} exit={{ x: "-105%" }} role="dialog" aria-label="Meni"
              onKeyDown={(e) => { if (e.key === "Escape") setDrawer(false); }}>
              <Sidebar collapsed={false} onNavigate={() => setDrawer(false)} badges={badges} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[92px]" : "lg:pl-[272px]")}>
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-2 px-4 sm:gap-3 md:px-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[84px] bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] backdrop-blur-xl [mask-image:linear-gradient(black_72%,transparent)]" />
          <button onClick={() => setDrawer(true)} aria-label="Otvori meni" className="glass flex size-10 shrink-0 items-center justify-center rounded-[13px] lg:hidden"><Menu className="size-[18px]" /></button>
          <span className="lg:hidden"><LogoMark size={28} /></span>
          <div className="hidden flex-1 sm:block"><SearchBox /></div>
          <div className="flex-1 sm:hidden" />
          <MailCheckButton />
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-16 pt-2 outline-none md:px-8 md:pt-4">{children}</main>
      </div>

      <Modal open={help} onOpenChange={setHelp} title="Prečice na tastaturi" description="Veći deo Klikera radi i bez miša.">
        <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 overflow-y-auto px-6 pb-6 pt-4 text-[13.5px] sm:grid-cols-2">
          {[["/", "Pretraga"], ["↑ ↓ Enter", "Kretanje kroz listu, otvaranje reda"], ["?", "Ovaj spisak"],
            ...NAV.flatMap((g) => g.items).filter((i) => i.key).map((i) => [`g ${i.key}`, i.label])].map(([k, l]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-1.5">
              <span className="text-muted">{l}</span><kbd className="rounded-md border border-line px-1.5 font-mono text-[12px] text-fg">{k}</kbd>
            </div>
          ))}
        </div>
      </Modal>
    </ShellContext.Provider>
  );
}
