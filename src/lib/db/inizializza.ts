import type { PrismaClient } from "@prisma/client";
import { MIGRAZIONI } from "./migrazioni";
import { popolaDatiIniziali } from "./seed";

/** Divide uno script SQL in singole istruzioni (Prisma ne esegue una per chiamata). */
function istruzioni(sql: string): string[] {
  return sql
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
}

async function tabellaEsiste(prisma: PrismaClient, nome: string): Promise<boolean> {
  const r = await prisma.$queryRawUnsafe<{ n: number | bigint }[]>(
    `SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='${nome.replace(/'/g, "''")}'`,
  );
  return Number(r[0]?.n ?? 0) > 0;
}

/**
 * Crea/aggiorna lo schema del database applicando le migrazioni mancanti,
 * poi inserisce i dati iniziali se il database è vuoto.
 */
export async function inizializzaDatabase(prisma: PrismaClient) {
  await prisma.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "_gym_migrazioni" ("nome" TEXT NOT NULL PRIMARY KEY, "applicata" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  );
  const applicate = new Set(
    (await prisma.$queryRawUnsafe<{ nome: string }[]>(`SELECT nome FROM "_gym_migrazioni"`)).map((r) => r.nome),
  );

  // Database creato in passato con `prisma db push`: lo schema iniziale c'è già.
  if (applicate.size === 0 && (await tabellaEsiste(prisma, "Cliente"))) {
    await prisma.$executeRawUnsafe(`INSERT INTO "_gym_migrazioni" ("nome") VALUES ('0001_iniziale')`);
    applicate.add("0001_iniziale");
  }

  for (const m of MIGRAZIONI) {
    if (applicate.has(m.nome)) continue;
    await prisma.$transaction(async (tx) => {
      for (const q of istruzioni(m.sql)) await tx.$executeRawUnsafe(q);
      await tx.$executeRawUnsafe(`INSERT INTO "_gym_migrazioni" ("nome") VALUES ('${m.nome}')`);
    });
    console.log(`[db] migrazione applicata: ${m.nome}`);
  }

  await popolaDatiIniziali(prisma);
}
