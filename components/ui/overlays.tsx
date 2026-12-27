"use client";
import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as SwitchP from "@radix-ui/react-switch";
import * as TabsP from "@radix-ui/react-tabs";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type OverlayProps = {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string;
  children: React.ReactNode; className?: string; hideTitle?: boolean;
};

function Shell({ open, onOpenChange, title, description, children, className, hideTitle, side }: OverlayProps & { side: "center" | "right" }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className={cn("fixed inset-0 z-50", side === "center" ? "bg-[var(--overlay)] backdrop-blur-[3px]" : "bg-[var(--overlay-soft)]")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
            </Dialog.Overlay>
            <div className={cn("pointer-events-none fixed inset-0 z-50 flex", side === "center" ? "items-end justify-center sm:items-center sm:p-6" : "justify-end sm:p-3")}>
              <Dialog.Content asChild forceMount aria-describedby={description ? undefined : undefined}>
                <motion.div
                  className={cn("glass-pop pointer-events-auto flex max-h-full flex-col overflow-hidden outline-none",
                    side === "center" ? "w-full rounded-t-[26px] sm:max-w-[560px] sm:rounded-[26px]" : "h-full w-full sm:max-w-[520px] sm:rounded-[26px]", className)}
                  initial={side === "center" ? { opacity: 0, y: 24, scale: 0.98 } : { x: "104%" }}
                  animate={side === "center" ? { opacity: 1, y: 0, scale: 1 } : { x: 0 }}
                  exit={side === "center" ? { opacity: 0, y: 16, scale: 0.98 } : { x: "104%" }}
                >
                  <div className={cn("flex items-start justify-between gap-4 px-6 pt-5", hideTitle && "sr-only")}>
                    <div className="min-w-0">
                      <Dialog.Title className="text-[18px] font-medium tracking-[-0.01em]">{title}</Dialog.Title>
                      {description ? <Dialog.Description className="mt-0.5 text-[13.5px] text-muted">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
                    </div>
                    <Dialog.Close className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-fg" aria-label="Zatvori">
                      <X className="size-4" />
                    </Dialog.Close>
                  </div>
                  {children}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function Modal(p: OverlayProps) { return <Shell {...p} side="center" />; }
export function Sheet(p: OverlayProps) { return <Shell {...p} side="right" />; }

export function Switch({ className, ...p }: React.ComponentProps<typeof SwitchP.Root>) {
  return (
    <SwitchP.Root
      className={cn("group relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer items-center rounded-full border border-line bg-sunken transition-colors duration-200 data-[state=checked]:border-transparent data-[state=checked]:bg-accent disabled:opacity-50", className)}
      {...p}
    >
      <SwitchP.Thumb className="block size-[20px] translate-x-[2px] rounded-full bg-[#fffaf5] shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform duration-200 ease-[cubic-bezier(.3,1.6,.5,1)] group-active:scale-x-110 data-[state=checked]:translate-x-[20px]" />
    </SwitchP.Root>
  );
}

export const Tabs = TabsP.Root;
export function TabsList({ className, ...p }: React.ComponentProps<typeof TabsP.List>) {
  return <TabsP.List className={cn("inline-flex h-10 items-center gap-1 rounded-[14px] border border-line bg-sunken p-1", className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: React.ComponentProps<typeof TabsP.Trigger>) {
  return (
    <TabsP.Trigger
      className={cn("inline-flex h-8 items-center gap-2 rounded-[10px] px-3.5 text-[13.5px] text-muted transition-colors hover:text-fg data-[state=active]:bg-solid data-[state=active]:font-medium data-[state=active]:text-fg data-[state=active]:shadow-[inset_0_1px_0_var(--highlight),0_1px_3px_rgba(0,0,0,0.18)]", className)}
      {...p}
    />
  );
}
export const TabsContent = TabsP.Content;
