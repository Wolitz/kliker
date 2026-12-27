"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { addMail } from "@/app/actions/mail";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/basics";
import { Modal } from "@/components/ui/overlays";
import { useUndoToast } from "@/components/record-form";

/** Ručno dodavanje: nalepljen tekst poruke ili .eml fajlovi sačuvani iz programa za poštu. */
export function AddMailButton() {
  const router = useRouter();
  const undoToast = useUndoToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <Button onClick={() => { setError(""); setOpen(true); }}><Plus />Dodaj poruku</Button>
      <Modal open={open} onOpenChange={setOpen} title="Dodaj poruku ručno" description="Nalepite tekst poruke iz banke ili od dobavljača, ili izaberite poruke sačuvane kao .eml fajl. Kliker će ih pročitati isto kao i poštu.">
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          start(async () => {
            const r = await addMail(data);
            if (!r.ok) { setError(r.error); return; }
            setOpen(false);
            undoToast(r.summary, r.activityId, r.detail);
            if (r.id) router.push(`/posta/${r.id}`); else router.refresh();
          });
        }}>
          <div className="grid gap-4 overflow-y-auto px-6 pb-2 pt-5 sm:grid-cols-2">
            <Field label="Pošiljalac" htmlFor="am-from" help="Ime i adresa, npr. Pekara <fakture@pekara.rs>"><Input id="am-from" name="from" /></Field>
            <Field label="Naslov" htmlFor="am-subject"><Input id="am-subject" name="subject" /></Field>
            <Field label="Tekst poruke" htmlFor="am-body" className="sm:col-span-2"><Textarea id="am-body" name="body" rows={9} placeholder={"Obaveštenje o prilivu\nIznos: 32.000,00 RSD\nPlatilac: …"} /></Field>
            <Field label="Ili sačuvane poruke (.eml)" htmlFor="am-files" className="sm:col-span-2"><input id="am-files" name="files" type="file" accept=".eml,message/rfc822" multiple className="block w-full text-[13px] text-muted file:mr-3 file:h-9 file:rounded-[12px] file:border file:border-line file:bg-panel file:px-3.5 file:text-[13.5px] file:text-fg" /></Field>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
            <p role="alert" className="min-h-5 text-[13px] text-bad">{error}</p>
            <div className="flex shrink-0 gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Odustani</Button><Button variant="primary" type="submit" disabled={pending}>{pending ? "Čitam…" : "Pročitaj"}</Button></div>
          </div>
        </form>
      </Modal>
    </>
  );
}
