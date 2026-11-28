import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { SchedaPdf, type LayoutPdf } from "./SchedaPdf";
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
  };
}

export async function generaPdf(scheda: Scheda, data?: Date): Promise<Buffer> {
  const layout = await layoutDaImpostazioni();
  return renderToBuffer(<SchedaPdf scheda={scheda} layout={layout} data={data} />);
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
