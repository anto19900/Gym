import { NextResponse } from "next/server";
import { gestisci } from "@/lib/api";
import { ErroreUtente } from "@/lib/anthropic";
import { estraiTestoDaFile } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Riceve un PDF o un'immagine di una scheda storica e restituisce il testo trascritto da Claude. */
export const POST = gestisci(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ErroreUtente("Nessun file ricevuto.");
  if (file.size > 20 * 1024 * 1024) throw new ErroreUtente("Il file è troppo grande (massimo 20 MB).");
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const testo = await estraiTestoDaFile(base64, file.type);
  return NextResponse.json({ testo, titolo: file.name.replace(/\.[^.]+$/, "") });
});
