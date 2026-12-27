"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { logReminder } from "@/app/actions/fees";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useUndoToast } from "@/components/record-form";

/** Otvara gotovu opomenu u programu za poštu i beleži da je pripremljena. Kliker sam ništa ne šalje. */
export function ReminderButton({ href, feeIds, label = "Opomena", ...btn }: { href: string; feeIds: string[]; label?: string } & ButtonProps) {
  const router = useRouter();
  const undoToast = useUndoToast();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" {...btn} disabled={pending}
      onClick={() => { window.location.href = href; start(async () => { const r = await logReminder(feeIds); if (r.ok) undoToast(r.summary, r.activityId, "Poruka je otvorena u Vašem programu za poštu. Pošaljite je odatle."); router.refresh(); }); }}>
      <Send />{label}
    </Button>
  );
}
