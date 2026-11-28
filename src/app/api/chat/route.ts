import { NextResponse } from "next/server";
import { z } from "zod";
import { gestisci } from "@/lib/api";
import { turnoChat, generaScheda } from "@/lib/ai";
import { SchedaSchema, DatiRaccoltiSchema, campiMancanti, type DatiRaccolti } from "@/lib/scheda-schema";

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
});

function unisci(a: Partial<DatiRaccolti> | null | undefined, b: Partial<DatiRaccolti>): Partial<DatiRaccolti> {
  const out: Partial<DatiRaccolti> = { ...(a ?? {}) };
  for (const [k, v] of Object.entries(b) as [keyof DatiRaccolti, unknown][]) {
    if (v !== null && v !== undefined && v !== "") (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

export const POST = gestisci(async (req: Request) => {
  const body = Corpo.parse(await req.json());
  const ctx = {
    clienteId: body.clienteId,
    schedaBaseId: body.schedaBaseId,
    bozza: body.bozza ?? null,
    datiRaccolti: body.datiRaccolti ?? null,
  };

  // Pulsante "Genera": salta la conversazione e genera direttamente.
  if (body.forza === "genera") {
    const dati = body.datiRaccolti ?? {};
    const scheda = await generaScheda({ dati, istruzioni: "", messaggi: body.messaggi, ctx: { ...ctx, bozza: null } });
    return NextResponse.json({
      risposta: `Ecco la scheda di ${scheda.datiCliente.nome}! Puoi modificarla cliccando sui campi, oppure chiedermi dei cambiamenti qui in chat.`,
      datiCliente: dati,
      mancanti: [],
      scheda,
    });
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

  return NextResponse.json({ risposta, datiCliente: dati, mancanti, scheda, azione: turno.azione });
});
