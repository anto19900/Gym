import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { getImpostazioni } from "@/lib/impostazioni";
import { compila, numeroWhatsApp, smtpConfigurato } from "@/lib/invio";
import { nomeFilePdf } from "@/lib/pdf/render";
import { leggiScheda } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Dati pronti per la finestra "Invia al cliente": testi compilati e contatti del cliente. */
export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const s = await prisma.scheda.findUnique({ where: { id }, include: { cliente: true } });
  if (!s) return nonTrovato("Scheda");
  const imp = await getImpostazioni();
  const scheda = leggiScheda(s.contenuto);
  const d = { nome: s.cliente.nome, cognome: s.cliente.cognome, titolo: s.titolo, palestra: imp.nomePalestra };
  return NextResponse.json({
    clienteId: s.clienteId,
    nome: s.cliente.nome,
    telefono: s.cliente.telefono,
    numeroWhatsApp: numeroWhatsApp(s.cliente.telefono),
    email: s.cliente.email,
    testo: compila(imp.testoMessaggio, d),
    oggetto: compila(imp.oggettoEmail, d),
    nomeFile: nomeFilePdf(scheda),
    emailConfigurata: await smtpConfigurato(),
  });
});
