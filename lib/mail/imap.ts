import { subDays } from "date-fns";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { RawEmail } from "./types";

/** Sirov tekst poruke (.eml ili ono što vrati IMAP) -> polja koja čitač koristi. */
export async function parseRaw(source: Buffer | string, fallbackId: string): Promise<RawEmail> {
  const m = await simpleParser(source);
  const from = m.from?.value[0];
  return {
    messageId: m.messageId ?? fallbackId, fromName: from?.name || from?.address || "Nepoznat pošiljalac", fromAddress: from?.address ?? "", subject: m.subject ?? "(bez naslova)",
    body: (m.text ?? "").trim(), receivedAt: m.date ?? new Date(), attachments: m.attachments.map((a) => a.filename ?? "prilog"),
  };
}

/**
 * Pravo sanduče preko IMAP-a (Gmail, Outlook i većina drugih). Samo čita: ništa ne briše i ne označava.
 * Podešava se u .env. Za Gmail treba "lozinka za aplikaciju", ne obična lozinka.
 * NAPOMENA: napisano po dokumentaciji biblioteke, ali nije isprobano na pravom sandučetu.
 */
export async function fetchImap(since: Date | null): Promise<RawEmail[]> {
  const { IMAP_HOST, IMAP_USER, IMAP_PASS, IMAP_PORT, IMAP_FOLDER } = process.env;
  if (!IMAP_HOST || !IMAP_USER || !IMAP_PASS) throw new Error("IMAP nije podešen. Upišite IMAP_HOST, IMAP_USER i IMAP_PASS u .env.");
  const client = new ImapFlow({ host: IMAP_HOST, port: Number(IMAP_PORT || 993), secure: true, auth: { user: IMAP_USER, pass: IMAP_PASS }, logger: false });
  const out: RawEmail[] = [];
  await client.connect();
  const lock = await client.getMailboxLock(IMAP_FOLDER || "INBOX");
  try {
    for await (const msg of client.fetch({ since: since ? subDays(since, 1) : subDays(new Date(), 60) }, { source: true, uid: true })) {
      if (msg.source) out.push(await parseRaw(msg.source, `imap-${IMAP_USER}-${msg.uid}`));
    }
  } finally {
    lock.release();
    await client.logout();
  }
  return out;
}
