import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = gestisci(async () => NextResponse.json(await prisma.schedaEsempio.findMany({ orderBy: { createdAt: "asc" } })));

export const POST = gestisci(async (req: Request) => {
  const dati = z
    .object({ titolo: z.string().trim().min(1, "Dai un titolo alla scheda"), contenuto: z.string().trim().min(20, "Il testo della scheda è troppo corto") })
    .parse(await req.json());
  return NextResponse.json(await prisma.schedaEsempio.create({ data: dati }), { status: 201 });
});
