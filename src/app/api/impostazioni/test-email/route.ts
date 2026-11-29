import { NextResponse } from "next/server";
import { z } from "zod";
import { gestisci } from "@/lib/api";
import { inviaEmail } from "@/lib/invio";

export const dynamic = "force-dynamic";

export const POST = gestisci(async (req: Request) => {
  const { a } = z.object({ a: z.string().trim().email("Indirizzo email non valido") }).parse(await req.json());
  await inviaEmail({ a, oggetto: "Prova invio – Gym Schede", testo: "Se leggi questo messaggio, l'invio delle schede via email funziona correttamente. 💪" });
  return NextResponse.json({ ok: true, messaggio: `Email di prova inviata a ${a}. Controlla la casella (anche nello spam).` });
});
