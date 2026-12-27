"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ChevronDown, Moon, PanelLeft, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/basics";
import { LogoMark } from "./logo";
import { NAV } from "./nav";
import { useShell } from "./context";

export function Sidebar({ collapsed, onToggle, onNavigate, badges }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; badges: Record<string, number> }) {
  const pathname = usePathname();
  const { kindergarten: business } = useShell();
  const { resolvedTheme, setTheme } = useTheme();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    try { setClosed(JSON.parse(localStorage.getItem("kliker.groups") ?? "{}")); } catch { /* first visit */ }
  }, []);
  const toggleGroup = (g: string) => setClosed((c) => {
    const next = { ...c, [g]: !c[g] };
    localStorage.setItem("kliker.groups", JSON.stringify(next));
    return next;
  });
  const dark = mounted ? resolvedTheme === "dark" : false;

  return (
    <div className="glass flex h-full flex-col rounded-panel">
      <div className={cn("flex h-[68px] shrink-0 items-center gap-3", collapsed ? "justify-center px-0" : "px-5")}>
        <LogoMark />
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="text-[15.5px] font-semibold tracking-[-0.02em]">Kliker</p>
            <p className="truncate text-[12px] text-muted">{business.name}</p>
          </div>
        )}
      </div>
      <nav aria-label="Glavni meni" className={cn("no-scrollbar flex-1 overflow-y-auto pb-3", collapsed ? "px-2.5" : "px-3")}>
        {NAV.map((g) => {
          const isClosed = !collapsed && closed[g.group];
          return (
            <div key={g.group} className="mt-3 first:mt-0">
              {collapsed ? <div className="mx-auto my-2 h-px w-6 bg-line" /> : (
                <button onClick={() => toggleGroup(g.group)} aria-expanded={!isClosed}
                  className="group flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-[12px] text-faint hover:text-muted">
                  {g.group}
                  <ChevronDown className={cn("size-3.5 opacity-0 transition-[transform,opacity] group-hover:opacity-100 group-focus-visible:opacity-100", isClosed && "-rotate-90 opacity-100")} />
                </button>
              )}
              {!isClosed && (
                <ul className="flex flex-col gap-0.5">
                  {g.items.map((it) => {
                    const active = it.href === "/" ? pathname === "/" : pathname === it.href || pathname.startsWith(it.href + "/");
                    const badge = badges[it.href];
                    return (
                      <li key={it.href}>
                        <Link href={it.href} prefetch onClick={onNavigate} aria-current={active ? "page" : undefined} title={collapsed ? it.label : undefined}
                          className={cn("relative flex h-9 items-center gap-3 rounded-[11px] text-[13.5px] transition-colors",
                            collapsed ? "justify-center" : "px-2.5",
                            active ? "bg-hover font-medium text-fg shadow-[inset_0_1px_0_var(--highlight)]" : "text-muted hover:bg-sunken hover:text-fg")}>
                          <it.icon className={cn("size-[17px] shrink-0", active && "text-accent")} strokeWidth={1.8} />
                          {!collapsed && <span className="truncate">{it.label}</span>}
                          {badge ? (
                            <span className={cn("tabular rounded-full bg-accent-soft text-[11px] font-medium text-accent", collapsed ? "absolute right-1 top-1 size-2 p-0 text-[0px]" : "ml-auto px-1.5 py-px")}>{badge}</span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <div className={cn("flex shrink-0 items-center gap-2 border-t border-line p-3", collapsed && "flex-col")}>
        {!collapsed && (
          <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-1">
            <Avatar name={business.ownerName} colour="#e8a06a" size={30} />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] font-medium">{business.ownerName}</p>
              <p className="text-[11.5px] text-faint">Direktorka</p>
            </div>
          </div>
        )}
        <button onClick={() => setTheme(dark ? "light" : "dark")} aria-label={dark ? "Svetla tema" : "Tamna tema"}
          className="flex size-8 items-center justify-center rounded-[10px] text-muted hover:bg-sunken hover:text-fg">
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        {onToggle && (
          <button onClick={onToggle} aria-label={collapsed ? "Proširi meni" : "Skupi meni"} aria-pressed={collapsed}
            className="flex size-8 items-center justify-center rounded-[10px] text-muted hover:bg-sunken hover:text-fg">
            <PanelLeft className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
