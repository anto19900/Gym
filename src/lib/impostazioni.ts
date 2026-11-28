import { prisma } from "./prisma";

export const MODELLO_PREDEFINITO = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

/** Modelli proposti nelle impostazioni (si può comunque scrivere un ID personalizzato). */
export const MODELLI_SUGGERITI = [
  { id: "claude-sonnet-5-5", etichetta: "Claude Sonnet 5.5 — consigliato (veloce ed economico)" },
  { id: "claude-opus-5-5", etichetta: "Claude Opus 5.5 — massima qualità" },
  { id: "claude-haiku-5-5", etichetta: "Claude Haiku 5.5 — il più economico" },
  { id: "claude-sonnet-4-6", etichetta: "Claude Sonnet 4.6 — generazione precedente" },
];

export async function getImpostazioni() {
  const esistenti = await prisma.impostazioni.findUnique({ where: { id: 1 } });
  if (esistenti) return esistenti;
  return prisma.impostazioni.create({ data: { id: 1, modello: MODELLO_PREDEFINITO } });
}

/** Chiave API effettiva: prima quella salvata nelle Impostazioni, poi la variabile d'ambiente. */
export function chiaveApiEffettiva(salvata: string): string {
  return salvata.trim() || (process.env.ANTHROPIC_API_KEY ?? "").trim();
}

export function mascheraChiave(k: string): string {
  if (!k) return "";
  if (k.length <= 12) return "••••";
  return `${k.slice(0, 10)}••••••••${k.slice(-4)}`;
}
