import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

/**
 * Indirizzo del database SQLite. I percorsi relativi sono risolti rispetto alla
 * cartella da cui si avvia l'app (la radice del progetto in sviluppo).
 */
export function urlDatabase(): string {
  const url = process.env.DATABASE_URL?.trim() || "file:./prisma/dev.db";
  if (!url.startsWith("file:")) return url;
  const percorso = url.slice("file:".length);
  const normale = percorso.replace(/\\/g, "/");
  if (normale.startsWith("/") || /^[a-zA-Z]:\//.test(normale)) return `file:${normale}`;
  // Concatenazione manuale (non path.resolve): evita che il bundler includa tutto il progetto
  const base = process.cwd().replace(/\\/g, "/").replace(/\/$/, "");
  return `file:${base}/${normale.replace(/^\.\//, "")}`;
}

/** Crea il client Prisma con l'adapter libSQL (modulo nativo N-API: funziona anche dentro Electron). */
export function creaPrismaClient(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaLibSql({ url: urlDatabase() }) });
}
