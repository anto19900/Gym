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
