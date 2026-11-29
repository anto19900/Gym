import { NextResponse } from "next/server";
import { z } from "zod";
import { gestisci } from "@/lib/api";
import { turnoChat, generaScheda } from "@/lib/ai";
import { SchedaSchema, DatiRaccoltiSchema, campiMancanti, type DatiRaccolti, type Scheda } from "@/lib/scheda-schema";
import { traduciErrore } from "@/lib/anthropic";
import { aggiornaConversazione } from "@/lib/conversazioni";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Corpo = z.object({
  messaggi: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
  clienteId: z.string().nullish(),
  schedaBaseId: z.string().nullish(),
  bozza: SchedaSchema.nullish(),
  datiRaccolti: DatiRaccoltiSchema.partial().nullish(),
  /** "genera": il titolare ha premuto il pulsante "Genera Scheda PDF" */
  forza: z.enum(["genera"]).nullish(),
  /** Se presente, domanda e risposta vengono salvate nella conversazione (anche se si cambia pagina) */
  conversazioneId: z.string().nullish(),
  /** Con forza "genera": parte da un modello di scheda e lo adatta al cliente */
  modelloId: z.string().nullish(),
});
type Corpo = z.infer<typeof Corpo>;
type Risultato = { risposta: string; datiCliente: Partial<DatiRaccolti>; mancanti: string[]; scheda: Scheda | null };

function unisci(a: Partial<DatiRaccolti> | null | undefined, b: Partial<DatiRaccolti>): Partial<DatiRaccolti> {
  const out: Partial<DatiRaccolti> = { ...(a ?? {}) };
  for (const [k, v] of Object.entries(b) as [keyof DatiRaccolti, unknown][]) {
    if (v !== null && v !== undefined && v !== "") (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

async function elabora(body: Corpo): Promise<Risultato> {
  const ctx = {
    clienteId: body.clienteId,
    schedaBaseId: body.schedaBaseId,
    modelloId: body.modelloId,
    bozza: body.bozza ?? null,
    datiRaccolti: body.datiRaccolti ?? null,
  };

  // Pulsante "Genera": salta la conversazione e genera direttamente.
  if (body.forza === "genera") {
    const dati = body.datiRaccolti ?? {};
    const istruzioni = body.modelloId ? "Adatta il modello di partenza a questo cliente." : "";
    const scheda = await generaScheda({ dati, istruzioni, messaggi: body.messaggi, ctx: { ...ctx, bozza: null } });
    return {
      risposta: `Ecco la scheda di ${scheda.datiCliente.nome}! Puoi modificarla cliccando sui campi, oppure chiedermi dei cambiamenti qui in chat.`,
      datiCliente: dati,
      mancanti: [],
      scheda,
    };
  }

  const turno = await turnoChat(body.messaggi, ctx);
  const dati = unisci(body.datiRaccolti, turno.datiCliente);
  const mancanti = campiMancanti(dati);

  let scheda = null;
  let risposta = turno.risposta;

  if (turno.azione === "modifica_scheda" && body.bozza) {
    scheda = await generaScheda({ dati, istruzioni: turno.istruzioni, messaggi: body.messaggi, ctx });
  } else if ((turno.azione === "genera_scheda" || turno.azione === "modifica_scheda") && mancanti.length === 0) {
    scheda = await generaScheda({ dati, istruzioni: turno.istruzioni, messaggi: body.messaggi, ctx: { ...ctx, bozza: null } });
  } else if (turno.azione === "genera_scheda" && mancanti.length > 0) {
    risposta = `Per preparare la scheda mi servono ancora: ${mancanti.join(", ")}.`;
  }

  return { risposta, datiCliente: dati, mancanti, scheda };
}

export const POST = gestisci(async (req: Request) => {
  const body = Corpo.parse(await req.json());
  const id = body.conversazioneId;
  const base = { clienteId: body.clienteId, schedaBaseId: body.schedaBaseId };

  // Salva subito la domanda e segna la conversazione "in corso"
  if (id) await aggiornaConversazione(id, { ...base, messaggi: body.messaggi, datiRaccolti: body.datiRaccolti }, { inCorso: true, errore: null });

  try {
    const r = await elabora(body);
    if (id) {
      await aggiornaConversazione(
        id,
        {
          ...base,
          messaggi: [...body.messaggi, { role: "assistant", content: r.risposta }],
          datiRaccolti: r.datiCliente,
          mancanti: r.mancanti,
          ...(r.scheda ? { bozza: r.scheda, schedaSalvataId: null } : {}),
        },
        { inCorso: false, errore: null },
      );
    }
    return NextResponse.json(r);
  } catch (err) {
    // La domanda non riuscita viene tolta: la pagina la rimette nella casella di testo
    if (id) {
      const { messaggio } = traduciErrore(err);
      await aggiornaConversazione(id, { messaggi: body.messaggi.slice(0, -1) }, { inCorso: false, errore: messaggio }).catch(() => {});
    }
    throw err;
  }
});
