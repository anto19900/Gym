import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const s = await prisma.scheda.findUnique({ where: { id }, include: { cliente: true } });
  if (!s) return nonTrovato("Scheda");
  return NextResponse.json({ ...s, contenuto: JSON.parse(s.contenuto) });
});

export const PATCH = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { noteInterne } = z.object({ noteInterne: z.string() }).parse(await req.json());
  const s = await prisma.scheda.update({ where: { id }, data: { noteInterne } });
  return NextResponse.json({ id: s.id, noteInterne: s.noteInterne });
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.scheda.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
