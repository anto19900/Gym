import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { ClienteInput } from "@/lib/validazione";
import { leggiSchedaSicura, schedaVuota } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const cliente = await prisma.cliente.findUnique({
    where: { id },
    include: {
      schede: { orderBy: { createdAt: "desc" } },
      misure: { orderBy: { data: "asc" } },
      abbonamenti: { orderBy: { scadenza: "desc" } },
    },
  });
  if (!cliente) return nonTrovato("Cliente");
  return NextResponse.json({
    ...cliente,
    // Una scheda danneggiata viene segnalata ma non blocca la pagina
    schede: cliente.schede.map((s) => {
      const contenuto = leggiSchedaSicura(s.contenuto);
      return { ...s, contenuto: contenuto ?? schedaVuota(), danneggiata: !contenuto };
    }),
  });
});

export const PUT = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const dati = ClienteInput.partial().parse(await req.json());
  let consenso = {};
  if (dati.consensoPrivacy !== undefined) {
    const attuale = await prisma.cliente.findUnique({ where: { id }, select: { consensoPrivacy: true } });
    // La data del consenso si registra quando viene dato, e si azzera se viene revocato
    if (dati.consensoPrivacy && !attuale?.consensoPrivacy) consenso = { consensoData: new Date() };
    if (!dati.consensoPrivacy) consenso = { consensoData: null };
  }
  const cliente = await prisma.cliente.update({ where: { id }, data: { ...dati, ...consenso } });
  return NextResponse.json(cliente);
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const c = await prisma.cliente.findUnique({ where: { id }, select: { nome: true, cognome: true } });
  if (!c) return nonTrovato("Cliente");
  // Cancellazione completa (diritto all'oblio): schede, misure e abbonamenti vanno via in cascata;
  // si eliminano anche le conversazioni della chat che lo riguardano.
  await prisma.$transaction([
    prisma.conversazione.deleteMany({ where: { OR: [{ clienteId: id }, { titolo: `${c.nome} ${c.cognome}`.trim() }] } }),
    prisma.cliente.delete({ where: { id } }),
  ]);
  return NextResponse.json({ ok: true });
});
