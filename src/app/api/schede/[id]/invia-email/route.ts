import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { inviaEmail } from "@/lib/invio";
import { generaPdf, nomeFilePdf } from "@/lib/pdf/render";
import { leggiScheda } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

const Corpo = z.object({
  a: z.string().trim().email("Indirizzo email non valido"),
  oggetto: z.string().trim().min(1).max(200),
  testo: z.string().max(5000),
  salvaNelCliente: z.boolean().default(true),
});

export const POST = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const body = Corpo.parse(await req.json());
  const s = await prisma.scheda.findUnique({ where: { id } });
  if (!s) return nonTrovato("Scheda");
  const scheda = leggiScheda(s.contenuto);
  const pdf = await generaPdf(scheda, s.createdAt);
  await inviaEmail({ a: body.a, oggetto: body.oggetto, testo: body.testo, allegato: { nome: nomeFilePdf(scheda), contenuto: pdf } });
  if (body.salvaNelCliente) await prisma.cliente.update({ where: { id: s.clienteId }, data: { email: body.a } });
  return NextResponse.json({ ok: true, messaggio: `Email inviata a ${body.a} con la scheda allegata.` });
});
