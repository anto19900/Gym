import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { getImpostazioni, mascheraChiave, chiaveApiEffettiva, MODELLI_SUGGERITI } from "@/lib/impostazioni";

export const dynamic = "force-dynamic";

export const GET = gestisci(async () => {
  const { apiKey, ...resto } = await getImpostazioni();
  const effettiva = chiaveApiEffettiva(apiKey);
  return NextResponse.json({
    ...resto,
    apiKeyMascherata: mascheraChiave(effettiva),
    apiKeyOrigine: apiKey ? "impostazioni" : effettiva ? "env" : "assente",
    modelliSuggeriti: MODELLI_SUGGERITI,
  });
});

const Aggiornamento = z
  .object({
    apiKey: z.string().trim(),
    modello: z.string().trim().min(1),
    filosofia: z.string(),
    regoleProblematiche: z.string(),
    tonoVoce: z.string(),
    nomePalestra: z.string(),
    sottotitolo: z.string(),
    colorePrimario: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colore non valido"),
    coloreSecondario: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colore non valido"),
    piePagina: z.string(),
    noteRiscaldamento: z.string(),
    logo: z.string().refine((v) => v === "" || /^data:image\/(png|jpe?g);base64,/.test(v), "Il logo deve essere PNG o JPG"),
    eserciziPerPagina: z.coerce.number().int().min(3).max(30),
    mostraDatiFisici: z.boolean(),
  })
  .partial();

export const PUT = gestisci(async (req: Request) => {
  const dati = Aggiornamento.parse(await req.json());
  await getImpostazioni();
  await prisma.impostazioni.update({ where: { id: 1 }, data: dati });
  return NextResponse.json({ ok: true });
});
