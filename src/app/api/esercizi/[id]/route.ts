import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { EsercizioInput } from "@/lib/validazione";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const dati = EsercizioInput.partial().parse(await req.json());
  if (dati.nome) {
    const doppio = await prisma.esercizio.findFirst({ where: { nome: dati.nome, NOT: { id } } });
    if (doppio) return NextResponse.json({ errore: `"${dati.nome}" è già nella libreria.` }, { status: 409 });
  }
  return NextResponse.json(await prisma.esercizio.update({ where: { id }, data: dati }));
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.esercizio.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
});
