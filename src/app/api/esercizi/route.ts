import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { EsercizioInput } from "@/lib/validazione";

export const dynamic = "force-dynamic";


export const GET = gestisci(async (req: Request) => {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const soloAttivi = url.searchParams.get("attivi") === "1";
  const esercizi = await prisma.esercizio.findMany({
    where: { ...(q ? { nome: { contains: q } } : {}), ...(soloAttivi ? { attivo: true } : {}) },
    orderBy: [{ gruppo: "asc" }, { nome: "asc" }],
  });
  return NextResponse.json(esercizi);
});

export const POST = gestisci(async (req: Request) => {
  const dati = EsercizioInput.parse(await req.json());
  const esiste = await prisma.esercizio.findUnique({ where: { nome: dati.nome } });
  if (esiste) return NextResponse.json({ errore: `"${dati.nome}" è già nella libreria.` }, { status: 409 });
  return NextResponse.json(await prisma.esercizio.create({ data: dati }), { status: 201 });
});
