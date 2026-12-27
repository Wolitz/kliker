import type { Metadata } from "next";
import { db } from "@/lib/db";
import { signOut } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { dateTime, money } from "@/lib/format";
import { mailSourceInfo } from "@/lib/mail/sources";
import { Badge, KV, PageHeader, Section } from "@/components/ui/basics";
import { RecordFormButton } from "@/components/record-form";
import { MailCheckButton } from "@/components/mail-check-button";

export const metadata: Metadata = { title: "Podešavanja" };

export default async function Podesavanja() {
  const k = await db.kindergarten.findFirstOrThrow();
  const src = mailSourceInfo();
  const code = "rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[12.5px]";
  return (
    <>
      <PageHeader title="Podešavanja">
        {process.env.APP_PASSWORD ? <form action={signOut}><Button type="submit">Odjavi se</Button></form> : null}
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Podaci o vrtiću" action={<RecordFormButton size="sm" resource="kindergarten" record={JSON.parse(JSON.stringify(k))} />}>
          <KV rows={[["Naziv", k.name], ["Direktorka", k.ownerName], ["Adresa", `${k.address}, ${k.city}`], ["PIB", k.pib], ["Tekući račun", k.bankAccount], ["E-pošta", k.email], ["Telefon", k.phone],
            ["Cena boravka", `${money(k.defaultFeePara)} mesečno`], ["Rok za uplatu", `${k.feeDueDay}. u mesecu`], ["Drugo dete", `${k.siblingDiscount}% popusta`]]} />
          <p className="mt-3 text-[12.5px] text-faint">Tekući račun i ime direktorke se upisuju u opomene roditeljima.</p>
        </Section>

        <Section title="Veza sa poštom" action={<Badge tone={src.kind === "imap" ? "good" : "warn"}>{src.kind === "imap" ? "Pravo sanduče" : "Probni režim"}</Badge>}>
          <KV rows={[["Izvor", src.kind === "imap" ? `${src.user} (${src.host})` : "Probne poruke koje Kliker sam pravi"], ["Poslednja provera", k.lastMailCheckAt ? dateTime(k.lastMailCheckAt) : "Još nije proveravano"]]} />
          <div className="mt-4"><MailCheckButton variant="glass" /></div>
          <h3 className="mt-6 text-[14px] font-medium">Kako se povezuje Gmail</h3>
          <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-[13.5px] text-muted">
            <li>Na Google nalogu uključite potvrdu u dva koraka, pa napravite „lozinku za aplikaciju“ (App password). To nije Vaša obična lozinka i može da se opozove u svakom trenutku.</li>
            <li>U fajl <span className={code}>.env</span> u fascikli aplikacije upišite: <span className={code}>MAIL_SOURCE=&quot;imap&quot;</span>, <span className={code}>IMAP_HOST=&quot;imap.gmail.com&quot;</span>, <span className={code}>IMAP_USER</span> (adresa) i <span className={code}>IMAP_PASS</span> (lozinka za aplikaciju).</li>
            <li>Ponovo pokrenite aplikaciju i pritisnite „Proveri poštu“.</li>
          </ol>
          <p className="mt-3 text-[12.5px] text-faint">Kliker poštu samo čita. Ne briše poruke, ne označava ih kao pročitane i ništa ne šalje. Lozinku upisujete samo Vi, u fajl na ovom računaru.</p>
        </Section>
      </div>
    </>
  );
}
