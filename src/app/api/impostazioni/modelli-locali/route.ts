import { NextResponse } from "next/server";
import { z } from "zod";
import { gestisci } from "@/lib/api";
import { getImpostazioni, configLocale } from "@/lib/impostazioni";
import { elencaModelliLocali } from "@/lib/llm-locale";

export const dynamic = "force-dynamic";

/** Elenca i modelli installati sul server locale. Accetta un URL non ancora salvato per provarlo prima. */
export const POST = gestisci(async (req: Request) => {
  const { url, apiKey } = z.object({ url: z.string().optional(), apiKey: z.string().optional() }).parse(await req.json().catch(() => ({})));
  const imp = await getImpostazioni();
  const cfg = configLocale({
    localUrl: url?.trim() || imp.localUrl,
    localModello: imp.localModello,
    localApiKey: apiKey?.trim() || imp.localApiKey,
  });
  const modelli = await elencaModelliLocali(cfg);
  return NextResponse.json({ url: cfg.url, modelli });
});
