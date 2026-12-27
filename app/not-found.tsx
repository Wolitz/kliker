import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="numeral text-[56px]">404</p>
        <h1 className="mt-2 text-[17px] font-medium">Ta stranica ne postoji</h1>
        <p className="mt-1 text-[13.5px] text-muted">Veza je možda stara ili je zapis obrisan.</p>
        <Link href="/" className="mt-5 inline-block rounded-full bg-accent px-4 py-2 text-[13.5px] font-medium text-accent-fg">Nazad na početnu</Link>
      </div>
    </main>
  );
}
