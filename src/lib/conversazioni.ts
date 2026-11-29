import type { Conversazione } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import { SchedaSchema, DatiRaccoltiSchema } from "./scheda-schema";

/** Oltre questo tempo una risposta "in corso" si considera interrotta (es. programma chiuso a metà). */
const SCADENZA_IN_CORSO_MS = 12 * 60 * 1000;

export const MessaggioSchema = z.object({ role: z.enum(["user", "assistant"]), content: z.string() });

/** Stato della chat salvabile (tutti i campi facoltativi: si aggiorna solo ciò che arriva). */
export const StatoConversazioneSchema = z.object({
  clienteId: z.string().nullish(),
  schedaBaseId: z.string().nullish(),
  messaggi: z.array(MessaggioSchema).optional(),
  datiRaccolti: DatiRaccoltiSchema.partial().nullish(),
  mancanti: z.array(z.string()).optional(),
  bozza: SchedaSchema.nullish(),
  schedaSalvataId: z.string().nullish(),
  chiusa: z.boolean().optional(),
});
export type StatoConversazione = z.infer<typeof StatoConversazioneSchema>;

function titoloDa(stato: StatoConversazione, attuale = ""): string {
  const d = stato.datiRaccolti;
  const nome = [d?.nome, d?.cognome].filter(Boolean).join(" ").trim();
  if (nome) return nome;
  const primo = stato.messaggi?.find((m) => m.role === "user")?.content.trim();
  if (primo) return primo.length > 40 ? `${primo.slice(0, 40)}…` : primo;
  return attuale || "Nuova conversazione";
}

/** Converte lo stato in campi del database. */
export function datiDb(stato: StatoConversazione, titoloAttuale = "") {
  return {
    ...(stato.clienteId !== undefined ? { clienteId: stato.clienteId ?? null } : {}),
    ...(stato.schedaBaseId !== undefined ? { schedaBaseId: stato.schedaBaseId ?? null } : {}),
    ...(stato.messaggi ? { messaggi: JSON.stringify(stato.messaggi) } : {}),
    ...(stato.datiRaccolti !== undefined ? { datiRaccolti: JSON.stringify(stato.datiRaccolti ?? {}) } : {}),
    ...(stato.mancanti ? { mancanti: JSON.stringify(stato.mancanti) } : {}),
    ...(stato.bozza !== undefined ? { bozza: stato.bozza ? JSON.stringify(stato.bozza) : null } : {}),
    ...(stato.schedaSalvataId !== undefined ? { schedaSalvataId: stato.schedaSalvataId ?? null } : {}),
    ...(stato.chiusa !== undefined ? { chiusa: stato.chiusa } : {}),
    titolo: titoloDa(stato, titoloAttuale),
  };
}

/** Converte una riga del database nello stato usato dalla pagina. */
export function inStato(c: Conversazione) {
  const scaduta = c.inCorso && Date.now() - c.updatedAt.getTime() > SCADENZA_IN_CORSO_MS;
  const leggi = <T,>(t: string | null, def: T): T => {
    try {
      return t ? (JSON.parse(t) as T) : def;
    } catch {
      return def;
    }
  };
  return {
    id: c.id,
    titolo: c.titolo,
    clienteId: c.clienteId,
    schedaBaseId: c.schedaBaseId,
    messaggi: leggi<z.infer<typeof MessaggioSchema>[]>(c.messaggi, []),
    datiRaccolti: leggi<Record<string, unknown>>(c.datiRaccolti, {}),
    mancanti: leggi<string[]>(c.mancanti, []),
    bozza: leggi<unknown>(c.bozza, null),
    schedaSalvataId: c.schedaSalvataId,
    inCorso: c.inCorso && !scaduta,
    errore: scaduta ? "La risposta si è interrotta (programma chiuso o problema di rete). Riprova." : c.errore,
    chiusa: c.chiusa,
    updatedAt: c.updatedAt,
  };
}

export async function aggiornaConversazione(id: string, stato: StatoConversazione, extra: { inCorso?: boolean; errore?: string | null } = {}) {
  const attuale = await prisma.conversazione.findUnique({ where: { id }, select: { titolo: true } });
  if (!attuale) return null;
  return prisma.conversazione.update({ where: { id }, data: { ...datiDb(stato, attuale.titolo), ...extra } });
}
