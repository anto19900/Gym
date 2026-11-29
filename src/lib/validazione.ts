import { z } from "zod";

export const ClienteInput = z.object({
  nome: z.string().trim().min(1, "Il nome è obbligatorio"),
  cognome: z.string().trim().min(1, "Il cognome è obbligatorio"),
  eta: z.coerce.number().int().positive().nullish(),
  sesso: z.string().nullish(),
  altezza: z.coerce.number().int().positive().nullish(),
  peso: z.coerce.number().positive().nullish(),
  obiettivo: z.string().nullish(),
  giorniSettimana: z.coerce.number().int().min(1).max(7).nullish(),
  problematiche: z.string().optional(),
  note: z.string().optional(),
  telefono: z.string().optional(),
  email: z.string().optional(),
  consensoPrivacy: z.boolean().optional(),
});

export const EsercizioInput = z.object({
  nome: z.string().trim().min(2, "Scrivi il nome dell'esercizio"),
  gruppo: z.string().trim().default("Altro"),
  attrezzo: z.string().trim().default(""),
  esecuzione: z.string().trim().default(""),
  videoUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "Il link del video deve iniziare con http:// o https://")
    .default(""),
  attivo: z.boolean().default(true),
});

/** Data "AAAA-MM-GG" (dai campi data delle pagine) → Date a mezzogiorno, per evitare problemi di fuso. */
export const DataGiorno = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data non valida")
  .transform((s) => new Date(`${s}T12:00:00`));

const numeroFacoltativo = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? Number(v.replace(",", ".")) : v),
  z.number().positive("Inserisci un numero valido").max(1000).nullable(),
);

export const MisuraInput = z.object({
  data: DataGiorno,
  peso: numeroFacoltativo,
  grasso: numeroFacoltativo,
  vita: numeroFacoltativo,
  fianchi: numeroFacoltativo,
  petto: numeroFacoltativo,
  braccio: numeroFacoltativo,
  coscia: numeroFacoltativo,
  note: z.string().max(500).default(""),
});

export const AbbonamentoInput = z
  .object({
    tipo: z.string().trim().min(1, "Indica il tipo di abbonamento").max(60),
    inizio: DataGiorno,
    scadenza: DataGiorno,
    importo: numeroFacoltativo,
    pagato: z.boolean().default(false),
    note: z.string().max(500).default(""),
  })
  .refine((a) => a.scadenza >= a.inizio, { message: "La scadenza deve essere dopo l'inizio", path: ["scadenza"] });
