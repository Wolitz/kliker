"use client";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/basics";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <Panel className="mx-auto mt-16 max-w-md p-8 text-center">
      <h1 className="text-[17px] font-medium">Stranica se nije učitala</h1>
      <p className="mt-1 text-[13.5px] text-muted">Podaci nisu izmenjeni. Pokušajte ponovo.</p>
      <Button variant="primary" className="mt-5" onClick={reset}>Pokušaj ponovo</Button>
    </Panel>
  );
}
