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
};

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
    cNum: { width: "5%" },
    cNome: { width: "33%", paddingRight: 4 },
    cSerie: { width: "8%", textAlign: "center" },
    cRip: { width: "12%", textAlign: "center" },
    cRec: { width: "9%", textAlign: "center" },
    cNote: { width: "33%", paddingLeft: 4 },
    nomeEs: { fontFamily: "Helvetica-Bold", fontSize: 9.5 },
    note: { fontSize: 8, color: "#4b5563" },
    boxNote: { borderLeftWidth: 3, borderLeftColor: l.colorePrimario, paddingLeft: 8, paddingVertical: 4, marginBottom: 8 },
    boxTitolo: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 2, color: l.coloreSecondario },
    footer: { position: "absolute", bottom: 20, left: 32, right: 32, borderTopWidth: 1, borderTopColor: "#e5e7eb", paddingTop: 6, flexDirection: "row", justifyContent: "space-between" },
    footerTesto: { fontSize: 7.5, color: "#6b7280", maxWidth: "85%" },
  });
}

export function SchedaPdf({ scheda, layout, data }: { scheda: Scheda; layout: LayoutPdf; data?: Date }) {
  const s = stili(layout);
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
                <Text style={[s.th, s.cNum]}>#</Text>
                <Text style={[s.th, s.cNome]}>Esercizio</Text>
                <Text style={[s.th, s.cSerie]}>Serie</Text>
                <Text style={[s.th, s.cRip]}>Ripetiz.</Text>
                <Text style={[s.th, s.cRec]}>Recup.</Text>
                <Text style={[s.th, s.cNote]}>Note tecniche</Text>
              </View>
              {b.giorno.esercizi.slice(b.da, b.a).map((e, j) => (
                <View key={j} style={[s.riga, { backgroundColor: (b.da + j) % 2 ? "#f9fafb" : "#ffffff" }]}>
                  <Text style={[s.cNum, { color: "#9ca3af" }]}>{b.da + j + 1}</Text>
                  <Text style={[s.cNome, s.nomeEs]}>{e.nome}</Text>
                  <Text style={s.cSerie}>{e.serie}</Text>
                  <Text style={s.cRip}>{e.ripetizioni}</Text>
                  <Text style={s.cRec}>{e.recupero}</Text>
                  <Text style={[s.cNote, s.note]}>{e.noteTecniche}</Text>
                </View>
              ))}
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
