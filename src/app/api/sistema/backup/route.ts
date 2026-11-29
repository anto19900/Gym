import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Copia coerente del database mentre il programma è aperto (VACUUM INTO).
 * Solo per l'app desktop: richiede il codice segreto generato a ogni avvio (GYM_TOKEN)
 * e scrive solo nella cartella dei backup (GYM_BACKUP_DIR), mai in percorsi scelti da fuori.
 */
export const POST = gestisci(async (req: Request) => {
  const token = process.env.GYM_TOKEN;
  const cartella = process.env.GYM_BACKUP_DIR;
  if (!token || !cartella || req.headers.get("x-gym-token") !== token) {
    return NextResponse.json({ errore: "Non autorizzato." }, { status: 403 });
  }
  const file = path.join(cartella, `manuale-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  await prisma.$executeRawUnsafe(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  return NextResponse.json({ ok: true, file });
});
