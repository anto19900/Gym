import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const dati = z.object({ nome: z.string().trim().min(1), categoria: z.string().trim(), attivo: z.boolean() }).partial().parse(await req.json());
  return NextResponse.json(await prisma.attrezzo.update({ where: { id }, data: dati }));
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.attrezzo.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
