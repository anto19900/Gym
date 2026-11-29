import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { getImpostazioni } from "@/lib/impostazioni";
import { numeroWhatsApp } from "@/lib/invio";
import { dataIt } from "@/lib/date";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Link WhatsApp con il promemoria di scadenza già scritto. */
export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const a = await prisma.abbonamento.findUnique({ where: { id }, include: { cliente: true } });
  if (!a) return nonTrovato("Abbonamento");
  const imp = await getImpostazioni();
  const testo = imp.testoPromemoria
    .replace(/\{nome\}/g, a.cliente.nome)
    .replace(/\{cognome\}/g, a.cliente.cognome)
    .replace(/\{abbonamento\}/g, a.tipo)
    .replace(/\{scadenza\}/g, dataIt(a.scadenza))
    .replace(/\{palestra\}/g, imp.nomePalestra);
  const numero = numeroWhatsApp(a.cliente.telefono);
  return NextResponse.json({ testo, numero, link: numero ? `https://wa.me/${numero}?text=${encodeURIComponent(testo)}` : null });
});
