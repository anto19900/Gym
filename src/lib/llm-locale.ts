/**
 * Collegamento a un LLM locale tramite API compatibile OpenAI (/v1/chat/completions).
 * Funziona con Ollama, LM Studio, llama.cpp (llama-server), vLLM, LocalAI, Jan, ecc.
 *
 * I modelli locali sono meno affidabili nel produrre JSON, quindi:
 *  1. si chiede l'output strutturato con `response_format: json_schema` (se il server lo supporta);
 *  2. altrimenti si ripiega su `json_object` o sul solo prompt con lo schema;
 *  3. la risposta viene ripulita (<think>, ```json) e validata con Zod;
 *  4. se non è valida, si fa un secondo tentativo indicando gli errori al modello.
 */
import { z } from "zod";
import { ErroreUtente } from "./anthropic";

export type ConfigLocale = { url: string; modello: string; apiKey: string };
export type MessaggioLocale = {
  role: "system" | "user" | "assistant";
  content: string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
};

type ModoJson = "json_schema" | "json_object" | "prompt";

// Ricorda quale modalità JSON funziona per ciascun server/modello (evita tentativi inutili).
const modoFunzionante = new Map<string, ModoJson>();

const TIMEOUT_MS = 15 * 60 * 1000; // i modelli su CPU possono essere molto lenti

export function normalizzaUrl(url: string): string {
  let u = url.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//.test(u)) u = `http://${u}`;
  // Comodità: se l'utente scrive solo host:porta, aggiunge /v1
  if (!/\/v\d+$/.test(u)) u = `${u}/v1`;
  return u;
}

function intestazioni(cfg: ConfigLocale): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(cfg.apiKey.trim() ? { Authorization: `Bearer ${cfg.apiKey.trim()}` } : {}),
  };
}

/** Converte lo schema Zod in JSON Schema "pulito" (senza limiti numerici enormi che confondono alcuni server). */
export function jsonSchemaDa(schema: z.ZodType): Record<string, unknown> {
  const js = z.toJSONSchema(schema, { io: "output" }) as Record<string, unknown>;
  const pulisci = (n: unknown): unknown => {
    if (Array.isArray(n)) return n.map(pulisci);
    if (n && typeof n === "object") {
      const o: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(n)) {
        if (k === "$schema") continue;
        if ((k === "minimum" || k === "maximum") && typeof v === "number" && Math.abs(v) >= Number.MAX_SAFE_INTEGER) continue;
        o[k] = pulisci(v);
      }
      return o;
    }
    return n;
  };
  return pulisci(js) as Record<string, unknown>;
}

function erroreRete(err: unknown, cfg: ConfigLocale): never {
  if (err instanceof ErroreUtente) throw err;
  const e = err as { name?: string; cause?: { code?: string } };
  if (e?.name === "TimeoutError" || e?.name === "AbortError")
    throw new ErroreUtente("L'AI locale ci ha messo troppo a rispondere. Prova un modello più piccolo o riduci i giorni/esercizi.", 504);
  const codice = e?.cause?.code ?? "";
  if (["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH", "ECONNRESET", "UND_ERR_SOCKET"].includes(codice) || err instanceof TypeError)
    throw new ErroreUtente(
      `Impossibile collegarsi all'AI locale su ${cfg.url}. Controlla che il programma (Ollama, LM Studio…) sia avviato e che l'indirizzo in Impostazioni → Collegamento AI sia corretto.`,
      503,
    );
  console.error(err);
  throw new ErroreUtente("Errore imprevisto nel collegamento all'AI locale.", 500);
}

async function erroreHttp(res: Response, cfg: ConfigLocale): Promise<ErroreUtente> {
  const testo = await res.text().catch(() => "");
  if (res.status === 401 || res.status === 403)
    return new ErroreUtente("Il server AI locale ha rifiutato l'accesso: controlla la chiave API locale nelle Impostazioni.", res.status);
  if (res.status === 404 || /model.*(not found|does not exist)|no such model/i.test(testo))
    return new ErroreUtente(
      `Il modello "${cfg.modello}" non è disponibile sul server locale. Con Ollama scaricalo con: ollama pull ${cfg.modello}`,
      404,
    );
  return new ErroreUtente(`Il server AI locale ha risposto con un errore (${res.status}): ${testo.slice(0, 300)}`, 502);
}

/** Legge una risposta in streaming SSE e restituisce il testo completo. */
async function leggiStream(res: Response): Promise<{ testo: string; troncato: boolean }> {
  if (!res.body) return { testo: "", troncato: false };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buffer = "";
  let testo = "";
  let troncato = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += dec.decode(value, { stream: true });
    const righe = buffer.split("\n");
    buffer = righe.pop() ?? "";
    for (const r of righe) {
      const riga = r.trim();
      if (!riga.startsWith("data:")) continue;
      const dati = riga.slice(5).trim();
      if (dati === "[DONE]") continue;
      try {
        const j = JSON.parse(dati);
        const scelta = j.choices?.[0];
        testo += scelta?.delta?.content ?? "";
        if (scelta?.finish_reason === "length") troncato = true;
        if (j.error) throw new ErroreUtente(`Errore dall'AI locale: ${j.error.message ?? JSON.stringify(j.error)}`, 502);
      } catch (e) {
        if (e instanceof ErroreUtente) throw e;
      }
    }
  }
  return { testo, troncato };
}

/** Una singola chiamata in streaming (lo streaming evita i timeout HTTP sulle generazioni lente). */
async function completamento(
  cfg: ConfigLocale,
  messaggi: MessaggioLocale[],
  opts: { maxTokens: number; modo?: ModoJson; schema?: Record<string, unknown> },
): Promise<{ testo: string; troncato: boolean } | { rifiutatoFormato: true }> {
  const corpo: Record<string, unknown> = {
    model: cfg.modello,
    messages: messaggi,
    stream: true,
    temperature: 0.4,
    max_tokens: opts.maxTokens,
  };
  if (opts.modo === "json_schema" && opts.schema)
    corpo.response_format = { type: "json_schema", json_schema: { name: "risposta", strict: true, schema: opts.schema } };
  if (opts.modo === "json_object") corpo.response_format = { type: "json_object" };

  let res: Response;
  try {
    res = await fetch(`${cfg.url}/chat/completions`, {
      method: "POST",
      headers: intestazioni(cfg),
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    erroreRete(e, cfg);
  }
  if (!res.ok) {
    // Server che non supporta response_format: lo segnaliamo per ripiegare su un'altra modalità
    if ((res.status === 400 || res.status === 422 || res.status === 500) && opts.modo && opts.modo !== "prompt") {
      const t = await res.text().catch(() => "");
      if (/response_format|json_schema|json_object|grammar|schema|format/i.test(t) || res.status === 400) return { rifiutatoFormato: true };
      throw new ErroreUtente(`Il server AI locale ha risposto con un errore (${res.status}): ${t.slice(0, 300)}`, 502);
    }
    throw await erroreHttp(res, cfg);
  }
  try {
    return await leggiStream(res);
  } catch (e) {
    erroreRete(e, cfg);
  }
}

/** Estrae l'oggetto JSON dal testo del modello (toglie ragionamenti <think> e blocchi ```json). */
export function estraiJson(testo: string): unknown {
  let t = testo.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*<\/think>/i, "").trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fence) t = fence[1].trim();
  const inizio = t.indexOf("{");
  const fine = t.lastIndexOf("}");
  if (inizio === -1 || fine <= inizio) throw new Error("nessun oggetto JSON nella risposta");
  return JSON.parse(t.slice(inizio, fine + 1));
}

/** Chiamata strutturata: restituisce sempre un oggetto valido secondo lo schema Zod, oppure lancia ErroreUtente. */
export async function chiamataStrutturataLocale<S extends z.ZodType>(
  cfg: ConfigLocale,
  opts: { schema: S; system: string; messages: { role: "user" | "assistant"; content: string }[]; maxTokens: number },
): Promise<z.infer<S>> {
  if (!cfg.modello.trim())
    throw new ErroreUtente("Non hai indicato il modello dell'AI locale. Vai su Impostazioni → Collegamento AI e scegline uno.");

  const schemaJson = jsonSchemaDa(opts.schema);
  const system = `${opts.system}

<formato_risposta>
Rispondi ESCLUSIVAMENTE con un singolo oggetto JSON valido che rispetta questo JSON Schema. Nessun testo prima o dopo, nessun commento, nessun blocco markdown. Tutti i campi sono obbligatori; usa null solo dove lo schema lo consente.
${JSON.stringify(schemaJson)}
</formato_risposta>`;

  const messaggi: MessaggioLocale[] = [{ role: "system", content: system }, ...opts.messages];
  const chiave = `${cfg.url}|${cfg.modello}`;
  const tutti: ModoJson[] = ["json_schema", "json_object", "prompt"];
  const noto = modoFunzionante.get(chiave);
  const modi: ModoJson[] = noto ? [noto, ...tutti.filter((m) => m !== noto)] : tutti;

  let ultimoErrore = "";
  for (let tentativo = 0; tentativo < 2; tentativo++) {
    let risultato: { testo: string; troncato: boolean } | null = null;
    for (const modo of modi) {
      const r = await completamento(cfg, messaggi, { maxTokens: opts.maxTokens, modo, schema: schemaJson });
      if ("rifiutatoFormato" in r) continue;
      modoFunzionante.set(chiave, modo);
      risultato = r;
      break;
    }
    if (!risultato) throw new ErroreUtente("Il server AI locale non ha accettato la richiesta. Prova un altro modello o aggiorna il programma (Ollama/LM Studio).", 502);
    if (risultato.troncato)
      throw new ErroreUtente("La risposta dell'AI locale è stata interrotta perché troppo lunga. Aumenta il contesto/limite di token del modello o riduci giorni ed esercizi.", 422);

    try {
      const grezzo = estraiJson(risultato.testo);
      const valido = opts.schema.safeParse(grezzo);
      if (valido.success) return valido.data;
      ultimoErrore = valido.error.issues
        .slice(0, 8)
        .map((i) => `${i.path.join(".") || "(radice)"}: ${i.message}`)
        .join("; ");
    } catch (e) {
      ultimoErrore = (e as Error).message;
    }
    // Secondo tentativo: rimanda al modello la sua risposta con gli errori da correggere
    messaggi.push(
      { role: "assistant", content: risultato.testo.slice(0, 20000) },
      { role: "user", content: `La risposta non è un JSON valido secondo lo schema (${ultimoErrore}). Rispondi di nuovo solo con l'oggetto JSON corretto e completo.` },
    );
  }
  throw new ErroreUtente(
    `L'AI locale non è riuscita a produrre una risposta nel formato richiesto (${ultimoErrore}). Riprova, oppure usa un modello più capace (consigliati: Qwen 2.5/3 da 14B in su, Llama 3.1 8B+, Mistral Small).`,
    502,
  );
}

/** Chiamata di solo testo (es. trascrizione di una scheda da immagine). */
export async function chiamataTestoLocale(cfg: ConfigLocale, messaggi: MessaggioLocale[], maxTokens = 8000): Promise<string> {
  if (!cfg.modello.trim()) throw new ErroreUtente("Non hai indicato il modello dell'AI locale nelle Impostazioni.");
  const r = await completamento(cfg, messaggi, { maxTokens });
  if ("rifiutatoFormato" in r) throw new ErroreUtente("Il server AI locale non ha accettato la richiesta.", 502);
  return r.testo.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/** Elenco dei modelli installati sul server locale (GET /v1/models). */
export async function elencaModelliLocali(cfg: ConfigLocale): Promise<string[]> {
  let res: Response;
  try {
    res = await fetch(`${cfg.url}/models`, { headers: intestazioni(cfg), signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    erroreRete(e, cfg);
  }
  if (!res.ok) throw await erroreHttp(res, cfg);
  const j = (await res.json()) as { data?: { id: string }[] };
  return (j.data ?? []).map((m) => m.id).sort();
}
