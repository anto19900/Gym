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
