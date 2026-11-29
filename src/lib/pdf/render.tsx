import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { SchedaPdf, type LayoutPdf, type MappaQr } from "./SchedaPdf";
import { prisma } from "../prisma";
import type { Scheda } from "../scheda-schema";
import { getImpostazioni } from "../impostazioni";

export async function layoutDaImpostazioni(): Promise<LayoutPdf> {
  const i = await getImpostazioni();
  return {
    nomePalestra: i.nomePalestra,
    sottotitolo: i.sottotitolo,
    colorePrimario: i.colorePrimario,
    coloreSecondario: i.coloreSecondario,
    piePagina: i.piePagina,
    noteRiscaldamento: i.noteRiscaldamento,
    logo: i.logo,
    eserciziPerPagina: i.eserciziPerPagina,
    mostraDatiFisici: i.mostraDatiFisici,
    colonneCarichi: i.colonneCarichi,
  };
}

/** QR code dei video della libreria per gli esercizi presenti nella scheda. */
async function qrDellaScheda(scheda: Scheda): Promise<MappaQr> {
  const imp = await getImpostazioni();
  if (!imp.qrVideo) return {};
  const nomi = [...new Set(scheda.giorniAllenamento.flatMap((g) => g.esercizi.map((e) => e.nome.trim().toLowerCase())))];
  if (!nomi.length) return {};
  const conVideo = await prisma.esercizio.findMany({ where: { videoUrl: { not: "" } }, select: { nome: true, videoUrl: true } });
  const mappa: MappaQr = {};
  for (const e of conVideo) {
    const chiave = e.nome.trim().toLowerCase();
    if (nomi.includes(chiave)) mappa[chiave] = await QRCode.toDataURL(e.videoUrl, { margin: 0, width: 96, errorCorrectionLevel: "M" });
  }
  return mappa;
}

export async function generaPdf(scheda: Scheda, data?: Date): Promise<Buffer> {
  const [layout, qr] = await Promise.all([layoutDaImpostazioni(), qrDellaScheda(scheda)]);
  return renderToBuffer(<SchedaPdf scheda={scheda} layout={layout} data={data} qr={qr} />);
}

export function nomeFilePdf(scheda: Scheda): string {
  const base = `Scheda ${scheda.datiCliente.nome} ${scheda.datiCliente.cognome}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/\s+/g, "_");
  return `${base || "Scheda"}_${new Date().toISOString().slice(0, 10)}.pdf`;
}

export function rispostaPdf(buffer: Buffer, nomeFile: string, download: boolean) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${nomeFile}"`,
      "Cache-Control": "no-store",
    },
  });
}
