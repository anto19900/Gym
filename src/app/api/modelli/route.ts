import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { SchedaSchema, leggiSchedaSicura, anonimizza } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";

export const GET = gestisci(async () => {
  const modelli = await prisma.modello.findMany({ orderBy: { nome: "asc" } });
  return NextResponse.json(
    modelli.map((m) => {
      const s = leggiSchedaSicura(m.contenuto);
      return {
        id: m.id,
        nome: m.nome,
        descrizione: m.descrizione,
        updatedAt: m.updatedAt,
        giorni: s?.giorniAllenamento.length ?? 0,
        esercizi: s?.giorniAllenamento.reduce((n, g) => n + g.esercizi.length, 0) ?? 0,
        obiettivo: s?.datiCliente.obiettivo ?? "",
        durataSettimane: s?.durataSettimane ?? 0,
      };
    }),
  );
});

export const POST = gestisci(async (req: Request) => {
  const dati = z
    .object({ nome: z.string().trim().min(2, "Dai un nome al modello").max(80), descrizione: z.string().max(300).default(""), scheda: SchedaSchema })
    .parse(await req.json());
  const m = await prisma.modello.create({ data: { nome: dati.nome, descrizione: dati.descrizione, contenuto: JSON.stringify(anonimizza(dati.scheda)) } });
  return NextResponse.json({ id: m.id }, { status: 201 });
});
