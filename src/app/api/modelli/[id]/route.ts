import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { SchedaSchema, leggiScheda, anonimizza } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const m = await prisma.modello.findUnique({ where: { id } });
  return m ? NextResponse.json({ ...m, contenuto: leggiScheda(m.contenuto) }) : nonTrovato("Modello");
});

export const PATCH = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const d = z
    .object({ nome: z.string().trim().min(2).max(80), descrizione: z.string().max(300), scheda: SchedaSchema })
    .partial()
    .parse(await req.json());
  const m = await prisma.modello.update({
    where: { id },
    data: { ...(d.nome ? { nome: d.nome } : {}), ...(d.descrizione !== undefined ? { descrizione: d.descrizione } : {}), ...(d.scheda ? { contenuto: JSON.stringify(anonimizza(d.scheda)) } : {}) },
  });
  return NextResponse.json({ id: m.id });
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.modello.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
});
