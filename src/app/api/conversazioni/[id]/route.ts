import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { StatoConversazioneSchema, aggiornaConversazione, inStato } from "@/lib/conversazioni";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const c = await prisma.conversazione.findUnique({ where: { id } });
  return c ? NextResponse.json(inStato(c)) : nonTrovato("Conversazione");
});

export const PUT = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const stato = StatoConversazioneSchema.parse(await req.json());
  // Mentre l'AI risponde è il server a salvare: si ignorano salvataggi concorrenti della pagina
  const attuale = await prisma.conversazione.findUnique({ where: { id }, select: { inCorso: true } });
  if (!attuale) return nonTrovato("Conversazione");
  if (attuale.inCorso) return NextResponse.json({ ok: false, inCorso: true });
  const c = await aggiornaConversazione(id, stato, { errore: null });
  return NextResponse.json(c ? { ok: true, updatedAt: c.updatedAt } : { ok: false });
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.conversazione.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
});
