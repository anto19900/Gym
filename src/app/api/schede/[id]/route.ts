import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { leggiScheda } from "@/lib/scheda-schema";
import { SchedaSchema } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const s = await prisma.scheda.findUnique({ where: { id }, include: { cliente: true } });
  if (!s) return nonTrovato("Scheda");
  return NextResponse.json({ ...s, contenuto: leggiScheda(s.contenuto) });
});

export const PATCH = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { noteInterne, contenuto } = z
    .object({ noteInterne: z.string().optional(), contenuto: SchedaSchema.optional() })
    .parse(await req.json());
  const s = await prisma.scheda.update({
    where: { id },
    data: {
      ...(noteInterne !== undefined ? { noteInterne } : {}),
      // Modifica rapida: il PDF viene rigenerato dal contenuto aggiornato
      ...(contenuto
        ? {
            contenuto: JSON.stringify(contenuto),
            titolo: contenuto.titoloScheda || "Scheda di allenamento",
            durataSettimane: contenuto.durataSettimane,
            obiettivo: contenuto.datiCliente.obiettivo,
          }
        : {}),
    },
  });
  return NextResponse.json({ ...s, contenuto: leggiScheda(s.contenuto) });
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.scheda.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
