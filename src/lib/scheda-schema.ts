import { z } from "zod";

/**
 * Struttura rigida della scheda di allenamento.
 * È lo "contratto" fra Claude (structured outputs), il database, l'editor e il PDF:
 * se la scheda supera questa validazione, il PDF non si può rompere.
 */
export const EsercizioSchema = z.object({
  nome: z.string().describe("Nome dell'esercizio con la nomenclatura del titolare"),
  serie: z.string().describe('Numero di serie, es. "4" oppure "3+1"'),
  ripetizioni: z.string().describe('Ripetizioni, es. "10", "8-10", "12/10/8", "30\\"", "MAX"'),
  recupero: z.string().describe("Recupero tra le serie, es. \"90''\" o \"2'\""),
  noteTecniche: z.string().describe("Note tecniche brevi (tempo, superserie, accorgimenti). Stringa vuota se nessuna."),
});

export const GiornoSchema = z.object({
  nomeGiorno: z.string().describe('Es. "Giorno A", "Giorno 1 - Lunedì"'),
  focusMuscolare: z.string().describe('Es. "Petto - Spalle - Tricipiti"'),
  esercizi: z.array(EsercizioSchema),
});

export const DatiClienteSchema = z.object({
  nome: z.string(),
  cognome: z.string(),
  eta: z.number().int().nullable(),
  altezza: z.number().int().nullable().describe("Altezza in cm"),
  peso: z.number().nullable().describe("Peso in kg"),
  obiettivo: z.string(),
  giorniSettimana: z.number().int(),
  problematiche: z.string().describe("Infortuni o problematiche; stringa vuota se nessuna"),
});

export const SchedaSchema = z.object({
  datiCliente: DatiClienteSchema,
  titoloScheda: z.string(),
  durataSettimane: z.number().int(),
  noteGenerali: z.string(),
  giorniAllenamento: z.array(GiornoSchema),
});

export type Esercizio = z.infer<typeof EsercizioSchema>;
export type Giorno = z.infer<typeof GiornoSchema>;
export type DatiCliente = z.infer<typeof DatiClienteSchema>;
export type Scheda = z.infer<typeof SchedaSchema>;

/** Dati raccolti durante la chat (ogni campo può mancare). */
export const DatiRaccoltiSchema = z.object({
  nome: z.string().nullable(),
  cognome: z.string().nullable(),
  eta: z.number().int().nullable(),
  altezza: z.number().int().nullable(),
  peso: z.number().nullable(),
  obiettivo: z.string().nullable(),
  giorniSettimana: z.number().int().nullable(),
  problematiche: z.string().nullable().describe('"nessuna" se il titolare ha detto che non ce ne sono'),
});
export type DatiRaccolti = z.infer<typeof DatiRaccoltiSchema>;

/** Risposta di Claude ad ogni messaggio della chat. */
export const TurnoChatSchema = z.object({
  risposta: z.string().describe("Messaggio per il titolare, in italiano, breve e cordiale"),
  datiCliente: DatiRaccoltiSchema.describe("Tutti i dati del cliente noti finora (cumulativi)"),
  azione: z
    .enum(["chiedi_info", "genera_scheda", "modifica_scheda", "conversazione"])
    .describe(
      "chiedi_info: mancano dati; genera_scheda: dati completi e il titolare vuole la scheda; modifica_scheda: esiste già una bozza e il titolare chiede di cambiarla; conversazione: altro",
    ),
  istruzioni: z
    .string()
    .describe("Per genera/modifica: istruzioni precise per il generatore (cosa creare o cambiare). Altrimenti stringa vuota."),
});
export type TurnoChat = z.infer<typeof TurnoChatSchema>;

export const CAMPI_OBBLIGATORI: { campo: keyof DatiRaccolti; etichetta: string }[] = [
  { campo: "nome", etichetta: "nome" },
  { campo: "cognome", etichetta: "cognome" },
  { campo: "eta", etichetta: "età" },
  { campo: "obiettivo", etichetta: "obiettivo" },
  { campo: "giorniSettimana", etichetta: "giorni di allenamento a settimana" },
];

export function campiMancanti(d: Partial<DatiRaccolti> | null | undefined): string[] {
  if (!d) return CAMPI_OBBLIGATORI.map((c) => c.etichetta);
  return CAMPI_OBBLIGATORI.filter(({ campo }) => {
    const v = d[campo];
    return v === null || v === undefined || v === "";
  }).map((c) => c.etichetta);
}

export function schedaVuota(): Scheda {
  return {
    datiCliente: { nome: "", cognome: "", eta: null, altezza: null, peso: null, obiettivo: "", giorniSettimana: 3, problematiche: "" },
    titoloScheda: "",
    durataSettimane: 4,
    noteGenerali: "",
    giorniAllenamento: [],
  };
}

/**
 * Legge il JSON di una scheda salvata in modo robusto: se il contenuto è danneggiato
 * lancia un errore chiaro invece di far fallire tutta la pagina.
 */
export function leggiScheda(contenuto: string): Scheda {
  let grezzo: unknown;
  try {
    grezzo = JSON.parse(contenuto);
  } catch {
    throw Object.assign(new Error("Questa scheda è danneggiata e non può essere letta."), { schedaDanneggiata: true });
  }
  const r = SchedaSchema.safeParse(grezzo);
  if (!r.success) throw Object.assign(new Error("Questa scheda è danneggiata e non può essere letta."), { schedaDanneggiata: true });
  return r.data;
}

/** Come leggiScheda, ma non lancia mai: per gli elenchi, dove una scheda rovinata non deve bloccare le altre. */
export function leggiSchedaSicura(contenuto: string): Scheda | null {
  try {
    return leggiScheda(contenuto);
  } catch {
    return null;
  }
}

/** Un modello non contiene dati personali: restano solo obiettivo e frequenza. */
export function anonimizza(s: Scheda): Scheda {
  return {
    ...s,
    datiCliente: { nome: "", cognome: "", eta: null, altezza: null, peso: null, obiettivo: s.datiCliente.obiettivo, giorniSettimana: s.datiCliente.giorniSettimana, problematiche: "" },
  };
}

