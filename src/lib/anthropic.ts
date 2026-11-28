import Anthropic from "@anthropic-ai/sdk";
import { getImpostazioni, chiaveApiEffettiva } from "./impostazioni";

/** Errore con messaggio già pronto da mostrare al titolare. */
export class ErroreUtente extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export async function getClient() {
  const imp = await getImpostazioni();
  const apiKey = chiaveApiEffettiva(imp.apiKey);
  if (!apiKey) {
    throw new ErroreUtente(
      "Manca la chiave API di Anthropic. Vai su Impostazioni → Collegamento AI e incolla la chiave.",
      400,
    );
  }
  return { client: new Anthropic({ apiKey, maxRetries: 2 }), modello: imp.modello || "claude-sonnet-5-5", impostazioni: imp };
}

/**
 * Capacità del modello scelto: i modelli recenti supportano `effort` e il fallback
 * lato server in caso di rifiuto; quelli più vecchi no, quindi non inviamo quei parametri.
 */
export function capacitaModello(modello: string) {
  const moderno = /^claude-(opus-5|sonnet-5|haiku-5|fable-5|opus-4-[678]|sonnet-4-6)/.test(modello);
  const fallback = /^claude-(opus-5-5|opus-5$|sonnet-5-5|fable-5)/.test(modello);
  return { effort: moderno, fallback };
}

/** Traduce gli errori dell'SDK in messaggi chiari in italiano. */
export function traduciErrore(err: unknown): { messaggio: string; status: number } {
  if (err instanceof ErroreUtente) return { messaggio: err.message, status: err.status };
  if (err instanceof Anthropic.AuthenticationError)
    return { messaggio: "La chiave API non è valida. Controllala in Impostazioni → Collegamento AI.", status: 401 };
  if (err instanceof Anthropic.PermissionDeniedError)
    return { messaggio: "La chiave API non ha i permessi per usare questo modello.", status: 403 };
  if (err instanceof Anthropic.NotFoundError)
    return { messaggio: "Il modello selezionato non esiste o non è disponibile. Scegline un altro in Impostazioni.", status: 404 };
  if (err instanceof Anthropic.RateLimitError)
    return { messaggio: "Troppe richieste in poco tempo. Attendi qualche secondo e riprova.", status: 429 };
  if (err instanceof Anthropic.BadRequestError) {
    const m = err.message.toLowerCase();
    if (m.includes("credit") || m.includes("billing"))
      return { messaggio: "Credito Anthropic esaurito: ricarica il tuo account su console.anthropic.com.", status: 402 };
    return { messaggio: `Richiesta non accettata dall'AI: ${err.message}`, status: 400 };
  }
  if (err instanceof Anthropic.APIConnectionTimeoutError)
    return { messaggio: "L'AI ci sta mettendo troppo a rispondere. Riprova tra poco.", status: 504 };
  if (err instanceof Anthropic.APIConnectionError)
    return { messaggio: "Problema di connessione a Internet: impossibile contattare l'AI. Controlla la rete e riprova.", status: 503 };
  if (err instanceof Anthropic.InternalServerError)
    return { messaggio: "Il servizio AI è momentaneamente sovraccarico. Riprova tra qualche minuto.", status: 503 };
  if (err instanceof Anthropic.APIError)
    return { messaggio: `Errore del servizio AI (${err.status ?? "?"}). Riprova tra poco.`, status: 502 };
  console.error(err);
  return { messaggio: "Si è verificato un errore imprevisto. Riprova.", status: 500 };
}
