import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { getImpostazioni } from "@/lib/impostazioni";
import { PrivacyPdf } from "@/lib/pdf/PrivacyPdf";
import { rispostaPdf } from "@/lib/pdf/render";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** Modulo di informativa e consenso privacy da stampare e far firmare. */
export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const c = await prisma.cliente.findUnique({ where: { id } });
  if (!c) return nonTrovato("Cliente");
  const i = await getImpostazioni();
  const pdf = await renderToBuffer(
    <PrivacyPdf palestra={i.nomePalestra} titolare={i.titolareTrattamento} testo={i.testoPrivacy} cliente={`${c.nome} ${c.cognome}`} logo={i.logo} colore={i.colorePrimario} />,
  );
  return rispostaPdf(pdf, `Privacy_${c.nome}_${c.cognome}.pdf`.replace(/\s+/g, "_"), false);
});
