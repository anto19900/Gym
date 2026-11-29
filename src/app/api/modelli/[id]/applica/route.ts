import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { DatiRaccoltiSchema, leggiScheda } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Usa un modello così com'è (senza AI): inserisce i dati del cliente nella scheda. */
export const POST = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const dati = DatiRaccoltiSchema.partial().parse(await req.json().catch(() => ({})));
  const m = await prisma.modello.findUnique({ where: { id } });
  if (!m) return nonTrovato("Modello");
  const s = leggiScheda(m.contenuto);
  return NextResponse.json({
    ...s,
    datiCliente: {
      nome: dati.nome ?? "",
      cognome: dati.cognome ?? "",
      eta: dati.eta ?? null,
      altezza: dati.altezza ?? null,
      peso: dati.peso ?? null,
      obiettivo: dati.obiettivo || s.datiCliente.obiettivo,
      giorniSettimana: dati.giorniSettimana ?? s.datiCliente.giorniSettimana,
      problematiche: dati.problematiche && dati.problematiche !== "nessuna" ? dati.problematiche : "",
    },
  });
});
