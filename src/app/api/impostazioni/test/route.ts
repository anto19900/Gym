import { NextResponse } from "next/server";
import { gestisci } from "@/lib/api";
import { testCollegamento } from "@/lib/ai";

export const dynamic = "force-dynamic";

export const POST = gestisci(async () => {
  const modello = await testCollegamento();
  return NextResponse.json({ ok: true, messaggio: `Collegamento riuscito! Modello in uso: ${modello}` });
});
