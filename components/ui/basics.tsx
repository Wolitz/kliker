import * as React from "react";
import Link from "next/link";
import { cn, initials } from "@/lib/utils";
import type { Tone } from "@/lib/categories";

export function Panel({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("glass rounded-panel", className)} {...p} />;
}

const tones: Record<Tone, string> = {
  neutral: "bg-sunken text-muted",
  muted: "bg-sunken text-faint",
  accent: "bg-accent-soft text-accent",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
};
export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

export function Avatar({ name, colour, size = 28, className }: { name: string; colour?: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-medium text-[#1c130c]", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: colour ?? "var(--line-strong)" }}
    >
      {initials(name)}
    </span>
  );
}

export const inputCls =
  "h-11 w-full rounded-[12px] border border-line bg-sunken px-3 text-[16px] text-fg sm:h-10 sm:text-[14px] placeholder:text-faint transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-accent-soft";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(inputCls, className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(inputCls, "h-auto min-h-[88px] py-2.5 leading-relaxed", className)} {...p} />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(inputCls, "appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9", className)}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23968d83' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...p} />
));
Select.displayName = "Select";

export function Field({ label, htmlFor, help, className, children }: { label: string; htmlFor?: string; help?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="label-quiet">{label}</label>
      {children}
      {help ? <p className="text-[12px] text-faint">{help}</p> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {icon ? <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-sunken text-faint [&_svg]:size-5">{icon}</div> : null}
      <p className="text-[15px] font-medium">{title}</p>
      {body ? <p className="max-w-sm text-[13.5px] text-muted">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-8">
      <div className="min-w-0">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] md:text-[30px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[14px] text-muted">{subtitle}</p> : null}
      </div>
      {children ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{children}</div> : null}
    </header>
  );
}

/** Filter chips driven by the URL, so every filtered list is linkable. */
export function Chips({ items, className }: { items: { label: string; href: string; active?: boolean; count?: number }[]; className?: string }) {
  return (
    <nav aria-label="Filteri" className={cn("no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1", className)}>
      {items.map((c) => (
        <Link key={c.href + c.label} href={c.href} scroll={false} aria-current={c.active ? "true" : undefined}
          className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] sm:h-8 transition-colors",
            c.active ? "border-transparent bg-fg text-bg font-medium" : "border-line bg-panel text-muted hover:text-fg hover:border-line-strong")}>
          {c.label}
          {c.count != null ? <span className={cn("tabular text-[12px]", c.active ? "opacity-70" : "text-faint")}>{c.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <span className="label-quiet">{label}</span>
      <span className="numeral text-[28px] sm:text-[34px]">{value}</span>
      {sub ? <span className="text-[12.5px] text-muted">{sub}</span> : null}
    </div>
  );
}

export function Summary({ items, className }: { items: { label: string; value: React.ReactNode; sub?: string }[]; className?: string }) {
  return (
    <dl className={cn("mb-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10", className)}>
      {items.map((i) => (
        <div key={i.label}><dt className="label-quiet">{i.label}</dt><dd className="numeral mt-1.5 text-[22px] sm:text-[26px]">{i.value}</dd>{i.sub ? <dd className="mt-1 text-[12px] text-faint">{i.sub}</dd> : null}</div>
      ))}
    </dl>
  );
}

export function KV({ rows, className }: { rows: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("flex flex-col text-[13.5px]", className)}>
      {rows.filter(([, v]) => v != null && v !== "").map(([k, v]) => (
        <div key={k} className="flex gap-4 border-b border-line py-2.5 last:border-0"><dt className="w-24 shrink-0 text-faint sm:w-28">{k}</dt><dd className="min-w-0 flex-1 text-fg">{v}</dd></div>
      ))}
    </dl>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("glass rounded-panel p-5 md:p-6", className)}>
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-[15px] font-medium">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-fg"><span aria-hidden>←</span>{children}</Link>;
}
