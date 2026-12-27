import type { Metadata } from "next";
import { SlidersHorizontal } from "lucide-react";
import { db } from "@/lib/db";
import { catLabel } from "@/lib/categories";
import { dateLong } from "@/lib/format";
import { PageHeader } from "@/components/ui/basics";
import { RecordList } from "@/components/record-list";
import { RecordFormButton } from "@/components/record-form";

export const metadata: Metadata = { title: "Pravila razvrstavanja" };

export default async function Pravila() {
  const rules = await db.rule.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <PageHeader title="Pravila razvrstavanja" subtitle="Kliker većinu poruka razvrsta sam. Pravilom mu kažete gde da stavi pošiljaoca kog ne prepoznaje. Pravila važe za poruke koje stignu posle.">
        <RecordFormButton resource="rule" variant="primary" defaults={{ field: "posiljalac", category: "ostalo" }} />
      </PageHeader>
      <RecordList
        columns={[{ label: "Kad", w: "1fr" }, { label: "Sadrži", w: "1.4fr" }, { label: "Razvrstaj kao", w: "1fr" }, { label: "Dodato", w: "130px", align: "right" }]}
        rows={rules.map((r) => ({ id: r.id, cells: [r.field === "posiljalac" ? "Pošiljalac" : "Tekst poruke", r.pattern, { badge: catLabel(r.category), tone: "accent" as const }, dateLong(r.createdAt)] }))}
        edit={{ resource: "rule", records: JSON.parse(JSON.stringify(rules)) }}
        empty={{ icon: <SlidersHorizontal />, title: "Još nema pravila", body: "Kad ispravite kategoriju neke transakcije u pošti, dugme „Uvek ovako“ napravi pravilo umesto Vas." }}
      />
    </>
  );
}
