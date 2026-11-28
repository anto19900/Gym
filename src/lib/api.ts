import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { traduciErrore } from "./anthropic";

/** Avvolge un handler e restituisce errori JSON con messaggi in italiano. */
export function gestisci<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof ZodError) {
        return NextResponse.json({ errore: "Dati non validi: controlla i campi inseriti." , dettagli: err.issues }, { status: 400 });
      }
      const { messaggio, status } = traduciErrore(err);
      return NextResponse.json({ errore: messaggio }, { status });
    }
  };
}

export function nonTrovato(cosa = "Elemento") {
  return NextResponse.json({ errore: `${cosa} non trovato.` }, { status: 404 });
}
