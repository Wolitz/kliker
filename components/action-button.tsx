"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useUndoToast } from "@/components/record-form";

type R = { ok: true; summary: string; activityId?: string; id?: string; detail?: string } | { ok: false; error: string };

/** A button that runs a server action, then shows the result as a toast with Undo. Pass the action already bound to its arguments. */
export function ActionButton({ action, goTo, note, children, ...btn }: { action: () => Promise<R>; goTo?: string; note?: string } & ButtonProps) {
  const router = useRouter();
  const undoToast = useUndoToast();
  const [pending, start] = useTransition();
  return (
    <Button {...btn} disabled={pending || btn.disabled} aria-busy={pending}
      onClick={() => start(async () => {
        const r = await action();
        if (!r.ok) { toast.error(r.error); return; }
        undoToast(r.summary, r.activityId, r.detail ?? note);
        if (goTo && r.id) router.push(`${goTo}/${r.id}`); else router.refresh();
      })}>
      {children}
    </Button>
  );
}
