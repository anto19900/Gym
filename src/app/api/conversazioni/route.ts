import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { StatoConversazioneSchema, datiDb, inStato } from "@/lib/conversazioni";

export const dynamic = "force-dynamic";

/** Elenco delle conversazioni recenti (senza i contenuti completi). */
export const GET = gestisci(async () => {
  const righe = await prisma.conversazione.findMany({ orderBy: { updatedAt: "desc" }, take: 30 });
  return NextResponse.json(
    righe.map((c) => {
      const s = inStato(c);
      return { id: s.id, titolo: s.titolo, updatedAt: s.updatedAt, chiusa: s.chiusa, inCorso: s.inCorso, haScheda: !!c.bozza, salvata: !!s.schedaSalvataId };
    }),
  );
});

export const POST = gestisci(async (req: Request) => {
  const stato = StatoConversazioneSchema.parse(await req.json());
  const c = await prisma.conversazione.create({ data: datiDb(stato) });
  return NextResponse.json(inStato(c), { status: 201 });
});
