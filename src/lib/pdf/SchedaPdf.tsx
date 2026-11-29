import React from "react";
import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import type { Scheda, Giorno } from "../scheda-schema";

export type LayoutPdf = {
  nomePalestra: string;
  sottotitolo: string;
  colorePrimario: string;
  coloreSecondario: string;
  piePagina: string;
  noteRiscaldamento: string;
  logo: string;
  eserciziPerPagina: number;
  mostraDatiFisici: boolean;
  /** Colonne vuote per i carichi: -1 = automatico (durata scheda, max 6), 0 = nessuna */
  colonneCarichi: number;
};

/** QR code (data URL PNG) per nome esercizio in minuscolo */
export type MappaQr = Record<string, string>;

export function numeroColonneCarichi(layout: Pick<LayoutPdf, "colonneCarichi">, durataSettimane: number): number {
  if (layout.colonneCarichi === 0) return 0;
  if (layout.colonneCarichi < 0) return Math.min(6, Math.max(1, durataSettimane || 4));
  return Math.min(8, layout.colonneCarichi);
}

/** Larghezze (%) delle colonne: con le colonne carichi le note vanno sotto il nome. */
function larghezze(nCarichi: number, conQr: boolean) {
  const carico = nCarichi > 6 ? 6 : 7;
  const qr = conQr ? 6 : 0;
  const fissi = { num: 4, serie: 7, rip: 10, rec: 8 };
  const sommaFissi = fissi.num + fissi.serie + fissi.rip + fissi.rec + qr;
  if (nCarichi > 0) {
    return { ...fissi, qr, carico, note: 0, nome: 100 - sommaFissi - nCarichi * carico };
  }
  return { ...fissi, qr, carico: 0, note: 30, nome: 100 - sommaFissi - 30 };
}

type Blocco = { giorno: Giorno; da: number; a: number; continua: boolean };

/** Distribuisce le giornate sulle pagine rispettando il massimo di esercizi per pagina. */
export function impagina(giorni: Giorno[], maxPerPagina: number): Blocco[][] {
  const max = Math.max(3, maxPerPagina || 10);
  const pagine: Blocco[][] = [[]];
  let usati = 0;
  for (const g of giorni) {
    let i = 0;
    const n = Math.max(g.esercizi.length, 1);
    while (i < n) {
      const spazio = max - usati;
      const restanti = n - i;
      // Se la giornata non sta nella pagina corrente ma starebbe in una nuova, va a capo.
      if (restanti > spazio && restanti <= max && usati > 0) {
        pagine.push([]);
        usati = 0;
        continue;
      }
      if (spazio <= 0) {
        pagine.push([]);
        usati = 0;
        continue;
      }
      const presi = Math.min(spazio, restanti);
      pagine[pagine.length - 1].push({ giorno: g, da: i, a: i + presi, continua: i > 0 });
      usati += presi;
      i += presi;
    }
  }
  return pagine.filter((p) => p.length > 0).length ? pagine.filter((p) => p.length > 0) : [[]];
}

function stili(l: LayoutPdf) {
  return StyleSheet.create({
    page: { paddingTop: 28, paddingBottom: 56, paddingHorizontal: 32, fontSize: 9.5, fontFamily: "Helvetica", color: "#1f2937" },
    header: { flexDirection: "row", alignItems: "center", borderBottomWidth: 3, borderBottomColor: l.colorePrimario, paddingBottom: 10, marginBottom: 12 },
    logo: { width: 64, height: 64, objectFit: "contain", marginRight: 14 },
    nomePalestra: { fontSize: 20, fontFamily: "Helvetica-Bold", color: l.coloreSecondario, textTransform: "uppercase" },
    sottotitolo: { fontSize: 9, color: "#6b7280", marginTop: 2 },
    titoloScheda: { fontSize: 14, fontFamily: "Helvetica-Bold", color: l.colorePrimario, marginTop: 3 },
    clienteBox: { flexDirection: "row", flexWrap: "wrap", backgroundColor: "#f3f4f6", borderRadius: 4, padding: 8, marginBottom: 12 },
    clienteCampo: { width: "25%", marginBottom: 3 },
    etichetta: { fontSize: 7, color: "#6b7280", textTransform: "uppercase" },
    valore: { fontSize: 10, fontFamily: "Helvetica-Bold" },
    giorno: { marginBottom: 12 },
    giornoHeader: { flexDirection: "row", justifyContent: "space-between", backgroundColor: l.coloreSecondario, color: "#ffffff", paddingVertical: 5, paddingHorizontal: 8, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
    giornoNome: { fontSize: 11, fontFamily: "Helvetica-Bold", color: "#ffffff" },
    giornoFocus: { fontSize: 9, color: "#ffffff" },
    riga: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#d1d5db", paddingVertical: 4, paddingHorizontal: 4, alignItems: "center" },
    rigaIntestazione: { flexDirection: "row", backgroundColor: l.colorePrimario, paddingVertical: 3, paddingHorizontal: 4 },
    th: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#ffffff", textTransform: "uppercase" },
    casellaCarico: { height: 16, borderWidth: 0.75, borderColor: "#cbd5e1", borderRadius: 2, backgroundColor: "#ffffff" },
    nomeEs: { fontFamily: "Helvetica-Bold", fontSize: 9.5 },
    note: { fontSize: 8, color: "#4b5563" },
    boxNote: { borderLeftWidth: 3, borderLeftColor: l.colorePrimario, paddingLeft: 8, paddingVertical: 4, marginBottom: 8 },
    boxTitolo: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 2, color: l.coloreSecondario },
    footer: { position: "absolute", bottom: 20, left: 32, right: 32, borderTopWidth: 1, borderTopColor: "#e5e7eb", paddingTop: 6, flexDirection: "row", justifyContent: "space-between" },
    footerTesto: { fontSize: 7.5, color: "#6b7280", maxWidth: "85%" },
  });
}

export function SchedaPdf({ scheda, layout, data, qr = {} }: { scheda: Scheda; layout: LayoutPdf; data?: Date; qr?: MappaQr }) {
  const s = stili(layout);
  const nCarichi = numeroColonneCarichi(layout, scheda.durataSettimane);
  const qrDi = (nome: string) => qr[nome.trim().toLowerCase()];
  const conQr = scheda.giorniAllenamento.some((g) => g.esercizi.some((e) => qrDi(e.nome)));
  const w = larghezze(nCarichi, conQr);
  const pct = (n: number) => `${n}%` as const;
  const settimane = Array.from({ length: nCarichi }, (_, i) => i + 1);
  const pagine = impagina(scheda.giorniAllenamento, layout.eserciziPerPagina);
  const dc = scheda.datiCliente;
  const dataStr = (data ?? new Date()).toLocaleDateString("it-IT");
  const logoValido = /^data:image\/(png|jpe?g);base64,/.test(layout.logo);

  const campiCliente: [string, string][] = [
    ["Cliente", `${dc.nome} ${dc.cognome}`.trim()],
    ["Obiettivo", dc.obiettivo],
    ["Frequenza", `${dc.giorniSettimana} gg / settimana`],
    ["Durata", `${scheda.durataSettimane} settimane`],
  ];
  if (layout.mostraDatiFisici) {
    if (dc.eta) campiCliente.push(["Età", `${dc.eta} anni`]);
    if (dc.altezza) campiCliente.push(["Altezza", `${dc.altezza} cm`]);
    if (dc.peso) campiCliente.push(["Peso", `${dc.peso} kg`]);
  }
  campiCliente.push(["Data", dataStr]);

  return (
    <Document title={`${scheda.titoloScheda} - ${dc.nome} ${dc.cognome}`} author={layout.nomePalestra}>
      {pagine.map((blocchi, indicePagina) => (
        <Page key={indicePagina} size="A4" style={s.page}>
          {/* Intestazione */}
          <View style={s.header} fixed>
            {logoValido ? <Image src={layout.logo} style={s.logo} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={s.nomePalestra}>{layout.nomePalestra}</Text>
              {layout.sottotitolo ? <Text style={s.sottotitolo}>{layout.sottotitolo}</Text> : null}
              <Text style={s.titoloScheda}>{scheda.titoloScheda}</Text>
            </View>
          </View>

          {indicePagina === 0 && (
            <View style={s.clienteBox}>
              {campiCliente.map(([k, v]) => (
                <View key={k} style={s.clienteCampo}>
                  <Text style={s.etichetta}>{k}</Text>
                  <Text style={s.valore}>{v || "-"}</Text>
                </View>
              ))}
              {dc.problematiche ? (
                <View style={{ width: "100%", marginTop: 2 }}>
                  <Text style={s.etichetta}>Attenzione</Text>
                  <Text style={{ fontSize: 9 }}>{dc.problematiche}</Text>
                </View>
              ) : null}
            </View>
          )}

          {blocchi.map((b, i) => (
            <View key={i} style={s.giorno} wrap={false}>
              <View style={s.giornoHeader}>
                <Text style={s.giornoNome}>
                  {b.giorno.nomeGiorno}
                  {b.continua ? " (continua)" : ""}
                </Text>
                <Text style={s.giornoFocus}>{b.giorno.focusMuscolare}</Text>
              </View>
              <View style={s.rigaIntestazione}>
                <Text style={[s.th, { width: pct(w.num) }]}>#</Text>
                <Text style={[s.th, { width: pct(w.nome), paddingRight: 4 }]}>Esercizio</Text>
                <Text style={[s.th, { width: pct(w.serie), textAlign: "center" }]}>Serie</Text>
                <Text style={[s.th, { width: pct(w.rip), textAlign: "center" }]}>Ripetiz.</Text>
                <Text style={[s.th, { width: pct(w.rec), textAlign: "center" }]}>Recup.</Text>
                {w.note > 0 && <Text style={[s.th, { width: pct(w.note), paddingLeft: 4 }]}>Note tecniche</Text>}
                {settimane.map((n) => (
                  <Text key={n} style={[s.th, { width: pct(w.carico), textAlign: "center" }]}>
                    Sett.{n}
                  </Text>
                ))}
                {conQr && <Text style={[s.th, { width: pct(w.qr), textAlign: "center" }]}>Video</Text>}
              </View>
              {b.giorno.esercizi.slice(b.da, b.a).map((e, j) => {
                const codice = qrDi(e.nome);
                return (
                  <View key={j} style={[s.riga, { backgroundColor: (b.da + j) % 2 ? "#f9fafb" : "#ffffff" }]}>
                    <Text style={{ width: pct(w.num), color: "#9ca3af" }}>{b.da + j + 1}</Text>
                    <View style={{ width: pct(w.nome), paddingRight: 4 }}>
                      <Text style={s.nomeEs}>{e.nome}</Text>
                      {w.note === 0 && e.noteTecniche ? <Text style={[s.note, { marginTop: 1 }]}>{e.noteTecniche}</Text> : null}
                    </View>
                    <Text style={{ width: pct(w.serie), textAlign: "center" }}>{e.serie}</Text>
                    <Text style={{ width: pct(w.rip), textAlign: "center" }}>{e.ripetizioni}</Text>
                    <Text style={{ width: pct(w.rec), textAlign: "center" }}>{e.recupero}</Text>
                    {w.note > 0 && <Text style={[s.note, { width: pct(w.note), paddingLeft: 4 }]}>{e.noteTecniche}</Text>}
                    {settimane.map((n) => (
                      <View key={n} style={{ width: pct(w.carico), paddingHorizontal: 2 }}>
                        <View style={s.casellaCarico} />
                      </View>
                    ))}
                    {conQr && (
                      <View style={{ width: pct(w.qr), alignItems: "center" }}>{codice ? <Image src={codice} style={{ width: 24, height: 24 }} /> : null}</View>
                    )}
                  </View>
                );
              })}
            </View>
          ))}

          {indicePagina === pagine.length - 1 && (
            <View wrap={false}>
              {scheda.noteGenerali ? (
                <View style={s.boxNote}>
                  <Text style={s.boxTitolo}>Note generali</Text>
                  <Text>{scheda.noteGenerali}</Text>
                </View>
              ) : null}
              {nCarichi > 0 ? (
                <Text style={[s.note, { marginBottom: 6 }]}>
                  Nelle colonne «Sett.» annota il carico usato (kg) ogni settimana: così vedi i tuoi progressi.
                </Text>
              ) : null}
              {layout.noteRiscaldamento ? (
                <View style={s.boxNote}>
                  <Text style={s.boxTitolo}>Riscaldamento ed esecuzione</Text>
                  <Text>{layout.noteRiscaldamento}</Text>
                </View>
              ) : null}
            </View>
          )}

          <View style={s.footer} fixed>
            <Text style={s.footerTesto}>{layout.piePagina}</Text>
            <Text style={s.footerTesto} render={({ pageNumber, totalPages }) => `${pageNumber}/${totalPages}`} />
          </View>
        </Page>
      ))}
    </Document>
  );
}
