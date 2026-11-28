import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = gestisci(async () =>
  NextResponse.json(await prisma.attrezzo.findMany({ orderBy: [{ categoria: "asc" }, { nome: "asc" }] })),
);

export const POST = gestisci(async (req: Request) => {
  const dati = z
    .object({ nome: z.string().trim().min(1, "Scrivi il nome dell'attrezzo"), categoria: z.string().trim().default("Altro") })
    .parse(await req.json());
  return NextResponse.json(await prisma.attrezzo.create({ data: { ...dati, categoria: dati.categoria || "Altro" } }), { status: 201 });
});
