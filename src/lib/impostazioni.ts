import { prisma } from "./prisma";
import { normalizzaUrl, type ConfigLocale } from "./llm-locale";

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

/** Configurazione effettiva dell'AI locale (Impostazioni, poi variabili d'ambiente). */
export function configLocale(imp: { localUrl: string; localModello: string; localApiKey: string }): ConfigLocale {
  return {
    url: normalizzaUrl(imp.localUrl.trim() || process.env.LOCAL_LLM_URL || "http://localhost:11434/v1"),
    modello: imp.localModello.trim() || process.env.LOCAL_LLM_MODEL || "",
    apiKey: imp.localApiKey.trim() || process.env.LOCAL_LLM_API_KEY || "",
  };
}

/** Preset dei server locali più diffusi. */
export const SERVER_LOCALI = [
  { nome: "Ollama", url: "http://localhost:11434/v1" },
  { nome: "LM Studio", url: "http://localhost:1234/v1" },
  { nome: "llama.cpp", url: "http://localhost:8080/v1" },
  { nome: "vLLM", url: "http://localhost:8000/v1" },
];
