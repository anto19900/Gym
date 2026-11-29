import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { ErroreUtente } from "@/lib/anthropic";
import { leggiFileClienti } from "@/lib/importa";

export const dynamic = "force-dynamic";

const Riga = z.object({
  nome: z.string(),
  cognome: z.string(),
  telefono: z.string(),
  email: z.string(),
  eta: z.number().int().nullable(),
  altezza: z.number().int().nullable(),
  peso: z.number().nullable(),
  obiettivo: z.string(),
  problematiche: z.string(),
  note: z.string(),
});

const chiave = (nome: string, cognome: string) => `${nome} ${cognome}`.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * POST con un file (multipart): restituisce l'anteprima, segnando i clienti già presenti.
 * POST con JSON { righe }: importa davvero, saltando i doppioni.
 */
export const POST = gestisci(async (req: Request) => {
  const esistenti = new Set((await prisma.cliente.findMany({ select: { nome: true, cognome: true } })).map((c) => chiave(c.nome, c.cognome)));

  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ErroreUtente("Nessun file ricevuto.");
    if (file.size > 10 * 1024 * 1024) throw new ErroreUtente("Il file è troppo grande (massimo 10 MB).");
    const { righe, colonne } = await leggiFileClienti(file.name, Buffer.from(await file.arrayBuffer()));
    // Segna sia i clienti già in archivio sia i doppioni dentro lo stesso file
    const visti = new Set(esistenti);
    return NextResponse.json({
      colonne,
      righe: righe.map((r) => {
        const k = chiave(r.nome, r.cognome);
        const giaPresente = visti.has(k);
        visti.add(k);
        return { ...r, giaPresente };
      }),
    });
  }

  const { righe } = z.object({ righe: z.array(Riga).max(5000) }).parse(await req.json());
  const nuove = [];
  const visti = new Set(esistenti);
  for (const r of righe) {
    const k = chiave(r.nome, r.cognome);
    if (!r.nome.trim() || visti.has(k)) continue;
    visti.add(k);
    nuove.push({ ...r, nome: r.nome.trim(), cognome: r.cognome.trim(), obiettivo: r.obiettivo || null });
  }
  if (nuove.length) await prisma.cliente.createMany({ data: nuove });
  return NextResponse.json({ importati: nuove.length, saltati: righe.length - nuove.length });
});
