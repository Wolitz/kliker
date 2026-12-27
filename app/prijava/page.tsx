"use client";
import { useActionState } from "react";
import { signIn } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input, Panel } from "@/components/ui/basics";
import { LogoMark } from "@/components/shell/logo";

export default function Prijava() {
  const [error, action, pending] = useActionState(signIn, null);
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Panel className="w-full max-w-sm p-7">
        <div className="flex items-center gap-3"><LogoMark size={34} /><h1 className="text-[19px] font-semibold tracking-[-0.02em]">Kliker</h1></div>
        <p className="mt-3 text-[13.5px] text-muted">Upišite lozinku da uđete u evidenciju vrtića.</p>
        <form action={action} className="mt-5 flex flex-col gap-4">
          <Field label="Lozinka" htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus aria-invalid={error ? true : undefined} /></Field>
          <p role="alert" className="min-h-5 text-[13px] text-bad">{error}</p>
          <Button variant="primary" size="lg" type="submit" disabled={pending}>{pending ? "Proveravam…" : "Uđi"}</Button>
        </form>
      </Panel>
    </main>
  );
}
