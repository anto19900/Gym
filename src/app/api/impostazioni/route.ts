import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { getImpostazioni, mascheraChiave, chiaveApiEffettiva, configLocale, MODELLI_SUGGERITI, SERVER_LOCALI } from "@/lib/impostazioni";

export const dynamic = "force-dynamic";

export const GET = gestisci(async () => {
  const { apiKey, localApiKey, smtpPassword, ...resto } = await getImpostazioni();
  const effettiva = chiaveApiEffettiva(apiKey);
  const locale = configLocale({ localUrl: resto.localUrl, localModello: resto.localModello, localApiKey });
  return NextResponse.json({
    ...resto,
    localUrlEffettivo: locale.url,
    localModelloEffettivo: locale.modello,
    localApiKeyMascherata: mascheraChiave(localApiKey),
    serverLocali: SERVER_LOCALI,
    smtpPasswordImpostata: smtpPassword !== "",
    apiKeyMascherata: mascheraChiave(effettiva),
    apiKeyOrigine: apiKey ? "impostazioni" : effettiva ? "env" : "assente",
    modelliSuggeriti: MODELLI_SUGGERITI,
  });
});

const Aggiornamento = z
  .object({
    apiKey: z.string().trim(),
    modello: z.string().trim().min(1),
    provider: z.enum(["anthropic", "locale"]),
    localUrl: z.string().trim().min(1, "Indica l'indirizzo del server locale"),
    localModello: z.string().trim(),
    localApiKey: z.string().trim(),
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
    colonneCarichi: z.coerce.number().int().min(-1).max(8),
    qrVideo: z.boolean(),
    soloLibreria: z.boolean(),
    testoMessaggio: z.string().max(1000),
    oggettoEmail: z.string().max(200),
    smtpHost: z.string().trim(),
    smtpPorta: z.coerce.number().int().min(1).max(65535),
    smtpSicuro: z.boolean(),
    smtpUtente: z.string().trim(),
    smtpPassword: z.string(),
    smtpMittente: z.string().trim(),
    testoPromemoria: z.string().max(1000),
    titolareTrattamento: z.string().max(200),
    testoPrivacy: z.string().max(10000),
  })
  .partial();

export const PUT = gestisci(async (req: Request) => {
  const dati = Aggiornamento.parse(await req.json());
  await getImpostazioni();
  await prisma.impostazioni.update({ where: { id: 1 }, data: dati });
  return NextResponse.json({ ok: true });
});
