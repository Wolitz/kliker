import type { Category } from "@/lib/categories";

export type RawEmail = { messageId: string; fromName: string; fromAddress: string; subject: string; body: string; receivedAt: Date; attachments?: string[] };

/** Jedna transakcija koju je čitač pronašao u poruci, pre upisa u bazu. */
export type Draft = {
  direction: "priliv" | "odliv"; amountPara: number; date: Date; category: Category; counterparty: string; description: string;
  reference?: string; state: "placeno" | "ceka"; dueAt?: Date; childId?: string; parentId?: string; staffId?: string; period?: string;
  confidence: number; reasons: string[];
};
export type Extraction = { kind: "transakcija" | "poruka" | "nebitno"; drafts: Draft[]; note: string; parentId?: string };

/** Sve što čitaču treba iz baze da bi prepoznao dete, roditelja, zaposlenog i pravila. */
export type Ctx = {
  children: { id: string; firstName: string; lastName: string; paymentRef: string; netFee: number; parents: { id: string; name: string }[] }[];
  parents: { id: string; name: string; email: string | null }[];
  staff: { id: string; name: string }[];
  rules: { field: string; pattern: string; category: string }[];
};

/** Izvor pošte. Demo sanduče i IMAP (Gmail i drugi) su iza istog interfejsa. */
export interface MailSource {
  name: string;
  fetchNew(since: Date | null): Promise<RawEmail[]>;
}
