import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

/**
 * Na Netlify-ju (i svuda gde aplikacija radi kao funkcija) disk je samo za čitanje, osim privremene fascikle.
 * Zato se tamo probna baza, napravljena pri izgradnji, kopira u privremenu fasciklu i koristi odatle.
 * Izmene traju dok se funkcija ne ugasi, a onda se sve vraća na probne podatke. Za prave podatke treba prava baza.
 */
export const hostedDemo = Boolean(process.env.KLIKER_DEMO || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT);

function demoUrl() {
  const bundled = path.join(process.cwd(), "prisma", "dev.db");
  const copy = path.join(os.tmpdir(), "kliker-demo.db");
  if (!fs.existsSync(copy)) fs.copyFileSync(bundled, copy);
  return `file:${copy.replace(/\\/g, "/")}`;
}

// Jedan klijent po procesu. Next u razvoju ponovo učitava module, pa ga čuvamo na globalThis.
const g = globalThis as unknown as { prisma?: PrismaClient };
export const db = g.prisma ?? (hostedDemo ? new PrismaClient({ datasourceUrl: demoUrl() }) : new PrismaClient());
if (process.env.NODE_ENV !== "production") g.prisma = db;
