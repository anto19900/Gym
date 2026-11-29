import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { leggiScheda } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Copia una scheda su un altro cliente, con i dati di quel cliente. */
export const POST = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { clienteId } = z.object({ clienteId: z.string().min(1, "Scegli il cliente") }).parse(await req.json());
  const [orig, cliente] = await Promise.all([prisma.scheda.findUnique({ where: { id } }), prisma.cliente.findUnique({ where: { id: clienteId } })]);
  if (!orig) return nonTrovato("Scheda");
  if (!cliente) return nonTrovato("Cliente");
  const s = leggiScheda(orig.contenuto);
  const copia = {
    ...s,
    datiCliente: {
      nome: cliente.nome,
      cognome: cliente.cognome,
      eta: cliente.eta,
      altezza: cliente.altezza,
      peso: cliente.peso,
      obiettivo: cliente.obiettivo || s.datiCliente.obiettivo,
      giorniSettimana: cliente.giorniSettimana || s.datiCliente.giorniSettimana,
      problematiche: cliente.problematiche,
    },
  };
  const nuova = await prisma.scheda.create({
    data: {
      clienteId,
      titolo: orig.titolo,
      obiettivo: copia.datiCliente.obiettivo,
      durataSettimane: orig.durataSettimane,
      contenuto: JSON.stringify(copia),
      noteInterne: `Copiata dalla scheda di un altro cliente il ${new Date().toLocaleDateString("it-IT")}.`,
    },
  });
  return NextResponse.json({ id: nuova.id, clienteId, avvisoProblematiche: !!cliente.problematiche }, { status: 201 });
});
