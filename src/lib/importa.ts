import { readSheet } from "read-excel-file/node";
import { ErroreUtente } from "./anthropic";

export type RigaImport = {
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  eta: number | null;
  altezza: number | null;
  peso: number | null;
  obiettivo: string;
  problematiche: string;
  note: string;
};

type Campo = keyof RigaImport | "nominativo" | "nascita";

/** Nomi di colonna riconosciuti (minuscolo, senza accenti/spazi). */
const SINONIMI: [Campo, RegExp][] = [
  ["nominativo", /^(nominativo|nomeecognome|cognomeenome|cliente|socio|iscritto)$/],
  ["nome", /^(nome|name|firstname)$/],
  ["cognome", /^(cognome|surname|lastname)$/],
  ["telefono", /^(telefono|tel|cellulare|cell|cel|mobile|phone|numero|whatsapp)$/],
  ["email", /^(email|mail|posta|indirizzoemail)$/],
  ["nascita", /^(datadinascita|nascita|natoil|nataail|datanascita|birthday|compleanno)$/],
  ["eta", /^(eta|anni|age)$/],
  ["altezza", /^(altezza|altezzacm|height|cm)$/],
  ["peso", /^(peso|pesokg|kg|weight)$/],
  ["obiettivo", /^(obiettivo|obiettivi|scopo|goal)$/],
  ["problematiche", /^(problematiche|patologie|infortuni|notemediche|problemi|salute)$/],
  ["note", /^(note|annotazioni|commenti)$/],
];

const normalizza = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");

/** Legge un CSV con ; o , come separatore e virgolette. */
function leggiCsv(testo: string): string[][] {
  const prima = testo.split(/\r?\n/, 1)[0] ?? "";
  const sep = (prima.match(/;/g)?.length ?? 0) >= (prima.match(/,/g)?.length ?? 0) ? ";" : ",";
  const righe: string[][] = [];
  let riga: string[] = [];
  let campo = "";
  let virgolette = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (virgolette) {
      if (c === '"' && testo[i + 1] === '"') (campo += '"'), i++;
      else if (c === '"') virgolette = false;
      else campo += c;
    } else if (c === '"') virgolette = true;
    else if (c === sep) riga.push(campo), (campo = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && testo[i + 1] === "\n") i++;
      riga.push(campo), righe.push(riga), (riga = []), (campo = "");
    } else campo += c;
  }
  if (campo || riga.length) riga.push(campo), righe.push(riga);
  return righe.filter((r) => r.some((x) => x.trim()));
}

function numero(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function etaDa(v: unknown): number | null {
  let d: Date | null = null;
  if (v instanceof Date) d = v;
  else if (typeof v === "string") {
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(v.trim());
    if (m) d = new Date(Number(m[3].length === 2 ? `19${m[3]}` : m[3]), Number(m[2]) - 1, Number(m[1]));
  }
  if (!d || Number.isNaN(+d)) return null;
  const oggi = new Date();
  let eta = oggi.getFullYear() - d.getFullYear();
  if (oggi < new Date(oggi.getFullYear(), d.getMonth(), d.getDate())) eta--;
  return eta > 0 && eta < 110 ? eta : null;
}

/** Converte un file Excel (.xlsx) o CSV nelle righe da importare, riconoscendo le colonne. */
export async function leggiFileClienti(nomeFile: string, contenuto: Buffer) {
  const est = nomeFile.toLowerCase().split(".").pop();
  let righe: unknown[][];
  if (est === "xlsx") {
    try {
      righe = (await readSheet(contenuto)) as unknown[][];
    } catch {
      throw new ErroreUtente("Non riesco a leggere il file Excel. Prova a salvarlo di nuovo come .xlsx oppure come CSV.");
    }
  } else if (est === "csv" || est === "txt") {
    righe = leggiCsv(contenuto.toString("utf8").replace(/^﻿/, ""));
  } else if (est === "xls") {
    throw new ErroreUtente("Il formato .xls (Excel vecchio) non è supportato: apri il file in Excel e salvalo come .xlsx o CSV.");
  } else {
    throw new ErroreUtente("Formato non supportato: carica un file Excel (.xlsx) o CSV.");
  }
  if (righe.length < 2) throw new ErroreUtente("Il file è vuoto o ha solo l'intestazione.");

  // Cerca la riga di intestazione tra le prime 5
  let iIntest = 0;
  let mappa: (Campo | null)[] = [];
  for (let i = 0; i < Math.min(5, righe.length); i++) {
    const m = righe[i].map((c) => {
      const t = normalizza(String(c ?? ""));
      return SINONIMI.find(([, re]) => re.test(t))?.[0] ?? null;
    });
    if (m.filter(Boolean).length > mappa.filter(Boolean).length) (mappa = m), (iIntest = i);
  }
  const riconosciute = new Set(mappa.filter(Boolean));
  if (!riconosciute.has("nome") && !riconosciute.has("nominativo")) {
    throw new ErroreUtente("Non trovo la colonna con il nome. L'intestazione deve contenere almeno «Nome» (e possibilmente «Cognome», «Telefono», «Email»).");
  }

  const risultato: RigaImport[] = [];
  for (const r of righe.slice(iIntest + 1)) {
    const v = (campo: Campo) => {
      const i = mappa.indexOf(campo);
      return i >= 0 ? r[i] : undefined;
    };
    const testo = (campo: Campo) => String(v(campo) ?? "").trim();
    let nome = testo("nome");
    let cognome = testo("cognome");
    if (!nome && testo("nominativo")) {
      const parti = testo("nominativo").split(/\s+/);
      // «Rossi Mario» o «Mario Rossi»: senza altre informazioni si assume Nome Cognome
      nome = parti[0] ?? "";
      cognome = parti.slice(1).join(" ");
    }
    if (!nome && !cognome) continue;
    risultato.push({
      nome,
      cognome,
      telefono: testo("telefono").replace(/\.0$/, ""),
      email: testo("email").toLowerCase(),
      eta: numero(v("eta")) ?? etaDa(v("nascita")),
      altezza: (() => {
        const a = numero(v("altezza"));
        return a ? Math.round(a < 3 ? a * 100 : a) : null; // 1,75 m → 175 cm
      })(),
      peso: numero(v("peso")),
      obiettivo: testo("obiettivo"),
      problematiche: testo("problematiche"),
      note: testo("note"),
    });
  }
  return { righe: risultato, colonne: [...riconosciute] };
}
