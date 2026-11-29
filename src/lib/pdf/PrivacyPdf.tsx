import React from "react";
import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import { PRIVACY_PREDEFINITA } from "../privacy-testo";

const st = StyleSheet.create({
  page: { padding: 48, fontSize: 10.5, fontFamily: "Helvetica", color: "#1f2937", lineHeight: 1.45 },
  header: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, paddingBottom: 10, marginBottom: 18 },
  logo: { width: 48, height: 48, objectFit: "contain", marginRight: 12 },
  titolo: { fontSize: 15, fontFamily: "Helvetica-Bold" },
  sotto: { fontSize: 9, color: "#6b7280" },
  h2: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6 },
  par: { marginBottom: 8, textAlign: "justify" },
  casella: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
  quadrato: { width: 11, height: 11, borderWidth: 1, borderColor: "#111827", marginRight: 8, marginTop: 2 },
  firme: { flexDirection: "row", justifyContent: "space-between", marginTop: 36 },
  firma: { width: "45%", borderTopWidth: 1, borderTopColor: "#111827", paddingTop: 4, fontSize: 9, color: "#4b5563" },
});

export function PrivacyPdf(p: { palestra: string; titolare: string; testo: string; cliente: string; logo: string; colore: string }) {
  const testo = (p.testo.trim() || PRIVACY_PREDEFINITA)
    .replace(/\{titolare\}/g, p.titolare || p.palestra)
    .replace(/\{palestra\}/g, p.palestra)
    .replace(/\{cliente\}/g, p.cliente);
  return (
    <Document title={`Consenso privacy - ${p.cliente}`} author={p.palestra}>
      <Page size="A4" style={st.page}>
        <View style={[st.header, { borderBottomColor: p.colore }]}>
          {/^data:image\/(png|jpe?g);base64,/.test(p.logo) ? <Image src={p.logo} style={st.logo} /> : null}
          <View>
            <Text style={st.titolo}>Informativa e consenso al trattamento dei dati</Text>
            <Text style={st.sotto}>{p.palestra}</Text>
          </View>
        </View>
        <Text style={st.par}>
          Il/La sottoscritto/a <Text style={{ fontFamily: "Helvetica-Bold" }}>{p.cliente}</Text> dichiara di aver ricevuto e letto la seguente informativa.
        </Text>
        <Text style={st.h2}>Informativa</Text>
        {testo.split(/\n\s*\n/).map((par, i) => (
          <Text key={i} style={st.par}>
            {par.trim()}
          </Text>
        ))}
        <Text style={st.h2}>Consenso</Text>
        <View style={st.casella}>
          <View style={st.quadrato} />
          <Text>ACCONSENTO al trattamento dei miei dati personali, compresi quelli relativi alla salute, per le finalità indicate.</Text>
        </View>
        <View style={st.casella}>
          <View style={st.quadrato} />
          <Text>NON ACCONSENTO.</Text>
        </View>
        <View style={st.firme}>
          <Text style={st.firma}>Luogo e data</Text>
          <Text style={st.firma}>Firma del cliente</Text>
        </View>
      </Page>
    </Document>
  );
}
