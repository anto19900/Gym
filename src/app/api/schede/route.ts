import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { SchedaSchema } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";

const Corpo = z.object({
  scheda: SchedaSchema,
  clienteId: z.string().nullish(),
  noteInterne: z.string().optional(),
});

/** Salva la scheda nello storico. Se il cliente non esiste lo crea (o lo trova per nome e cognome). */
export const POST = gestisci(async (req: Request) => {
  const { scheda, clienteId, noteInterne } = Corpo.parse(await req.json());
  const dc = scheda.datiCliente;

  const datiFisici = {
    eta: dc.eta ?? undefined,
    altezza: dc.altezza ?? undefined,
    peso: dc.peso ?? undefined,
    obiettivo: dc.obiettivo || undefined,
    giorniSettimana: dc.giorniSettimana || undefined,
  };

  // Tutto in una transazione: o si salvano cliente e scheda insieme, o niente
  const { salvata, cliente } = await prisma.$transaction(async (tx) => {
    let cliente = clienteId ? await tx.cliente.findUnique({ where: { id: clienteId } }) : null;
    if (!cliente) cliente = await tx.cliente.findFirst({ where: { nome: dc.nome.trim(), cognome: dc.cognome.trim() } });
    if (!cliente) {
      cliente = await tx.cliente.create({
        data: { nome: dc.nome.trim() || "Senza nome", cognome: dc.cognome.trim(), problematiche: dc.problematiche, ...datiFisici },
      });
    } else {
      // Aggiorna i dati fisici con quelli più recenti
      cliente = await tx.cliente.update({
        where: { id: cliente.id },
        data: { ...datiFisici, ...(dc.problematiche ? { problematiche: dc.problematiche } : {}) },
      });
    }
    const salvata = await tx.scheda.create({
      data: {
        clienteId: cliente.id,
        titolo: scheda.titoloScheda || "Scheda di allenamento",
        obiettivo: dc.obiettivo,
        durataSettimane: scheda.durataSettimane,
        contenuto: JSON.stringify(scheda),
        noteInterne: noteInterne ?? "",
      },
    });
    return { salvata, cliente };
  });
  return NextResponse.json({ id: salvata.id, clienteId: cliente.id }, { status: 201 });
});
