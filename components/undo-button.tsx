"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";
import { undoAction } from "@/app/actions/records";
import { Button } from "@/components/ui/button";

export function UndoButton({ activityId, label }: { activityId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" disabled={pending} aria-label={`Poništi: ${label}`} onClick={() => start(async () => { const r = await undoAction(activityId); if (r.ok) toast(r.message); else toast.error(r.message); router.refresh(); })}>
      <Undo2 />{pending ? "Poništavam…" : "Poništi"}
    </Button>
  );
}
