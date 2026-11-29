import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { DataGiorno } from "@/lib/validazione";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const d = z
    .object({ pagato: z.boolean(), tipo: z.string().trim().min(1).max(60), scadenza: DataGiorno, note: z.string().max(500), importo: z.number().positive().nullable() })
    .partial()
    .parse(await req.json());
  return NextResponse.json(await prisma.abbonamento.update({ where: { id }, data: d }));
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.abbonamento.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
});
