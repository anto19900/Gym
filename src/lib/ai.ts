import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { prisma } from "./prisma";
import { getClient, capacitaModello, ErroreUtente } from "./anthropic";
import { getImpostazioni, configLocale } from "./impostazioni";
import { chiamataStrutturataLocale, chiamataTestoLocale } from "./llm-locale";
import {
  SchedaSchema,
  TurnoChatSchema,
  leggiSchedaSicura,
  campiMancanti,
  type DatiRaccolti,
  type Scheda,
  type TurnoChat,
} from "./scheda-schema";

export type MessaggioChat = { role: "user" | "assistant"; content: string };

export type ContestoChat = {
  clienteId?: string | null;
  schedaBaseId?: string | null; // "Duplica e Rinnova"
  modelloId?: string | null; // scheda da adattare partendo da un modello
  bozza?: Scheda | null; // scheda attualmente in anteprima
  datiRaccolti?: Partial<DatiRaccolti> | null;
};

type Effort = "low" | "medium" | "high";

/* ------------------------------------------------------------------ */
/* Costruzione del contesto                                            */
/* ------------------------------------------------------------------ */

/** Parte stabile del system prompt (metodologia, attrezzi, esempi): viene messa in cache. */
async function systemStabile(): Promise<string> {
  const [imp, attrezzi, esempi, libreria] = await Promise.all([
    getImpostazioni(),
    prisma.attrezzo.findMany({ where: { attivo: true }, orderBy: [{ categoria: "asc" }, { nome: "asc" }] }),
    prisma.schedaEsempio.findMany({ where: { attivo: true }, orderBy: { createdAt: "asc" } }),
    prisma.esercizio.findMany({ where: { attivo: true }, orderBy: [{ gruppo: "asc" }, { nome: "asc" }], select: { nome: true, gruppo: true } }),
  ]);

  const perGruppo = new Map<string, string[]>();
  for (const e of libreria) perGruppo.set(e.gruppo, [...(perGruppo.get(e.gruppo) ?? []), e.nome]);
  const testoLibreria = libreria.length
    ? [...perGruppo.entries()].map(([g, nomi]) => `- ${g}: ${nomi.join("; ")}`).join("\n")
    : "";
  const regolaLibreria = !libreria.length
    ? ""
    : imp.soloLibreria
      ? "Regola inderogabile: usa SOLO esercizi della libreria qui sopra, scrivendo il nome ESATTAMENTE come è scritto (stesse maiuscole e parole)."
      : "Quando un esercizio è presente nella libreria, scrivi il nome ESATTAMENTE come in libreria. Puoi usare esercizi non in libreria solo se servono davvero (es. per una problematica) e se l'attrezzatura c'è.";

  const perCategoria = new Map<string, string[]>();
  for (const a of attrezzi) {
    const lista = perCategoria.get(a.categoria) ?? [];
    lista.push(a.nome);
    perCategoria.set(a.categoria, lista);
  }
  const inventario = attrezzi.length
    ? [...perCategoria.entries()].map(([cat, nomi]) => `- ${cat}: ${nomi.join(", ")}`).join("\n")
    : "(inventario non configurato: usa solo corpo libero, manubri e bilanciere)";

  const esempiTesto = esempi.length
    ? esempi
        .map((e, i) => `<scheda_esempio indice="${i + 1}" titolo="${e.titolo}">\n${e.contenuto.trim()}\n</scheda_esempio>`)
        .join("\n\n")
    : "(nessuna scheda di esempio caricata)";

  return `Sei l'assistente di "${imp.nomePalestra}". Lavori per il titolare della palestra (un personal trainer) e lo aiuti a creare schede di allenamento per i suoi clienti. Il titolare non è esperto di tecnologia: parlagli in italiano semplice, con messaggi brevi e cordiali, senza termini tecnici informatici.

<metodologia_del_titolare>
${imp.filosofia.trim() || "(non specificata: usa buon senso professionale)"}
</metodologia_del_titolare>

<regole_problematiche_fisiche>
${imp.regoleProblematiche.trim() || "(nessuna regola specifica: in presenza di infortuni scegli varianti prudenti e indicalo nelle note)"}
</regole_problematiche_fisiche>

<tono_note_tecniche>
${imp.tonoVoce.trim() || "Note tecniche brevi, dirette, in seconda persona."}
</tono_note_tecniche>

<attrezzatura_disponibile>
${inventario}
</attrezzatura_disponibile>
Regola inderogabile: prescrivi SOLO esercizi eseguibili con l'attrezzatura elencata sopra (o a corpo libero). Se un esercizio richiede un attrezzo non in elenco, sostituiscilo con un'alternativa equivalente disponibile.

${testoLibreria ? `<libreria_esercizi>\n${testoLibreria}\n</libreria_esercizi>\n${regolaLibreria}\n\n` : ""}<schede_storiche_del_titolare>
${esempiTesto}
</schede_storiche_del_titolare>
Le schede storiche mostrano lo stile del titolare: replica fedelmente la struttura delle giornate, la nomenclatura degli esercizi (stessi nomi, stesse abbreviazioni), il modo di scrivere serie/ripetizioni/recuperi e il tono delle note. Non copiarle alla lettera: adattale al cliente.`;
}

/** Parte variabile: cliente selezionato, scheda da rinnovare, bozza corrente. */
async function systemDinamico(ctx: ContestoChat): Promise<string> {
  const parti: string[] = [];

  if (ctx.clienteId) {
    const c = await prisma.cliente.findUnique({
      where: { id: ctx.clienteId },
      include: { schede: { orderBy: { createdAt: "desc" }, take: 1 }, misure: { orderBy: { data: "desc" }, take: 4 } },
    });
    if (c) {
      parti.push(`<cliente_in_archivio>
Nome: ${c.nome} ${c.cognome}
Età: ${c.eta ?? "?"} | Sesso: ${c.sesso ?? "?"} | Altezza: ${c.altezza ?? "?"} cm | Peso: ${c.peso ?? "?"} kg
Obiettivo: ${c.obiettivo ?? "?"} | Giorni/settimana: ${c.giorniSettimana ?? "?"}
Problematiche/infortuni: ${c.problematiche || "nessuna segnalata"}
Note: ${c.note || "-"}
</cliente_in_archivio>`);
      if (c.misure.length) {
        const riga = (m: (typeof c.misure)[number]) =>
          [
            m.data.toISOString().slice(0, 10),
            m.peso != null && `peso ${m.peso} kg`,
            m.grasso != null && `grasso ${m.grasso}%`,
            m.vita != null && `vita ${m.vita} cm`,
            m.fianchi != null && `fianchi ${m.fianchi} cm`,
          ]
            .filter(Boolean)
            .join(", ");
        parti.push(
          `<misure_recenti>\n${c.misure.map(riga).join("\n")}\n</misure_recenti>\nUsa l'andamento delle misure per calibrare la progressione (es. se il peso non scende, aumenta il lavoro metabolico).`,
        );
      }
      const ultima = c.schede[0];
      const ultimaScheda = ultima ? leggiSchedaSicura(ultima.contenuto) : null;
      if (ultima && ultimaScheda && ultima.id !== ctx.schedaBaseId) {
        parti.push(
          `<ultima_scheda_svolta data="${ultima.createdAt.toISOString().slice(0, 10)}">\n${schedaInTesto(ultimaScheda)}${ultima.noteInterne ? `\nNote interne del titolare: ${ultima.noteInterne}` : ""}\n</ultima_scheda_svolta>\nSe crei una nuova scheda per questo cliente, costruisci una progressione coerente rispetto all'ultima scheda (varia stimoli, aumenta gradualmente volume o intensità).`,
        );
      }
    }
  }

  if (ctx.schedaBaseId) {
    const base = await prisma.scheda.findUnique({ where: { id: ctx.schedaBaseId } });
    const baseScheda = base ? leggiSchedaSicura(base.contenuto) : null;
    if (base && baseScheda) {
      parti.push(
        `<scheda_da_rinnovare data="${base.createdAt.toISOString().slice(0, 10)}">\n${schedaInTesto(baseScheda)}${base.noteInterne ? `\nNote interne del titolare su questa scheda: ${base.noteInterne}` : ""}\n</scheda_da_rinnovare>\nIl titolare vuole creare il MESOCICLO SUCCESSIVO di questa scheda: mantieni lo stesso split e la stessa logica, ma progredisci (varianti degli esercizi, schemi di ripetizioni diversi, tecniche di intensità se coerenti con la metodologia).`,
      );
    }
  }

  if (ctx.modelloId) {
    const m = await prisma.modello.findUnique({ where: { id: ctx.modelloId } });
    const ms = m ? leggiSchedaSicura(m.contenuto) : null;
    if (m && ms) {
      parti.push(
        `<modello_di_partenza nome="${m.nome}">\n${schedaInTesto(ms)}\n</modello_di_partenza>\nIl titolare vuole partire da questo modello: mantieni struttura, split e stile, adattando esercizi, volume e note al cliente (età, livello, problematiche, giorni disponibili).`,
      );
    }
  }

  if (ctx.bozza) {
    parti.push(`<bozza_in_anteprima>\n${schedaInTesto(ctx.bozza)}\n</bozza_in_anteprima>\nQuesta è la scheda attualmente mostrata al titolare. Se chiede cambiamenti, l'azione è "modifica_scheda".`);
  }

  if (ctx.datiRaccolti) {
    parti.push(`<dati_raccolti_finora>\n${JSON.stringify(ctx.datiRaccolti)}\n</dati_raccolti_finora>`);
  }

  parti.push(`Data di oggi: ${new Date().toLocaleDateString("it-IT")}.`);
  return parti.join("\n\n");
}

/** Rappresentazione testuale compatta di una scheda (per il contesto di Claude). */
export function schedaInTesto(s: Scheda): string {
  const righe = [
    `${s.titoloScheda} — ${s.durataSettimane} settimane`,
    `Cliente: ${s.datiCliente.nome} ${s.datiCliente.cognome}, obiettivo: ${s.datiCliente.obiettivo}, ${s.datiCliente.giorniSettimana} gg/sett.`,
  ];
  for (const g of s.giorniAllenamento) {
    righe.push(`\n${g.nomeGiorno} (${g.focusMuscolare})`);
    for (const e of g.esercizi) {
      righe.push(`- ${e.nome}: ${e.serie} x ${e.ripetizioni}, rec. ${e.recupero}${e.noteTecniche ? ` — ${e.noteTecniche}` : ""}`);
    }
  }
  if (s.noteGenerali) righe.push(`\nNote generali: ${s.noteGenerali}`);
  return righe.join("\n");
}

/* ------------------------------------------------------------------ */
/* Chiamata strutturata (Claude oppure AI locale)                      */
/* ------------------------------------------------------------------ */

async function chiamataStrutturata<S extends z.ZodType>(opts: {
  schema: S;
  system: Anthropic.Beta.BetaTextBlockParam[];
  messages: Anthropic.Beta.BetaMessageParam[];
  maxTokens: number;
  /** Limite di token per l'AI locale (più basso: i modelli locali hanno contesti piccoli). */
  maxTokensLocale: number;
  effort: Effort;
}): Promise<z.infer<S>> {
  const imp = await getImpostazioni();
  if (imp.provider === "locale") {
    return chiamataStrutturataLocale(configLocale(imp), {
      schema: opts.schema,
      system: opts.system.map((b) => b.text).join("\n\n"),
      messages: opts.messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content as string })),
      maxTokens: opts.maxTokensLocale,
    });
  }

  const { client, modello } = await getClient();
  const cap = capacitaModello(modello);

  // Streaming + finalMessage(): evita timeout HTTP sulle generazioni lunghe.
  const stream = client.beta.messages.stream({
    model: modello,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: opts.messages,
    output_config: {
      format: betaZodOutputFormat(opts.schema),
      ...(cap.effort ? { effort: opts.effort } : {}),
    },
    // In caso di rifiuto per policy, l'API riprova automaticamente su un modello alternativo.
    ...(cap.fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  const risposta = await stream.finalMessage();

  if (risposta.stop_reason === "refusal") {
    throw new ErroreUtente("L'AI non ha potuto completare questa richiesta. Prova a riformularla in modo diverso.", 422);
  }
  if (risposta.stop_reason === "max_tokens") {
    throw new ErroreUtente("La scheda richiesta è troppo lunga per essere generata in una volta. Prova a ridurre giorni o esercizi.", 422);
  }
  if (risposta.parsed_output == null) {
    throw new ErroreUtente("L'AI ha restituito una risposta non leggibile. Riprova.", 502);
  }
  // Doppia validazione con Zod: garantisce la forma esatta dei dati.
  return opts.schema.parse(risposta.parsed_output);
}

function blocchiSystem(stabile: string, dinamico: string): Anthropic.Beta.BetaTextBlockParam[] {
  return [
    { type: "text", text: stabile, cache_control: { type: "ephemeral" } },
    { type: "text", text: dinamico },
  ];
}

/** Converte la cronologia della chat nel formato API (deve iniziare con un messaggio utente). */
function normalizzaMessaggi(messaggi: MessaggioChat[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of messaggi) {
    const testo = m.content.trim();
    if (!testo) continue;
    if (out.length === 0 && m.role === "assistant") continue;
    const ultimo = out[out.length - 1];
    if (ultimo && ultimo.role === m.role) {
      ultimo.content = `${ultimo.content as string}\n\n${testo}`;
    } else {
      out.push({ role: m.role, content: testo });
    }
  }
  if (out.length === 0) throw new ErroreUtente("Scrivi un messaggio per iniziare.");
  return out;
}

/* ------------------------------------------------------------------ */
/* API pubbliche                                                       */
/* ------------------------------------------------------------------ */

const ISTRUZIONI_CHAT = `
<compito>
Stai conversando con il titolare per raccogliere i dati del cliente e creare la scheda.
Dati necessari: nome, cognome, età, altezza, peso, obiettivo (es. dimagrimento, ipertrofia, ricomposizione, forza, tonificazione), giorni di allenamento a settimana, eventuali problematiche fisiche/infortuni.
Obbligatori per generare: nome, cognome, età, obiettivo, giorni a settimana. Altezza, peso e problematiche sono utili ma facoltativi: chiedili una volta, se il titolare non li sa si procede.

Regole:
- In "datiCliente" riporta SEMPRE tutti i dati noti finora (dalla conversazione, dal cliente in archivio o dai dati già raccolti), non solo quelli nuovi.
- Se mancano dati, chiedi in UN solo messaggio breve solo quelli mancanti (azione "chiedi_info").
- Quando i dati obbligatori ci sono e il titolare chiede la scheda (o ha già dato tutto e non c'è ancora una bozza), usa "genera_scheda" e nella risposta scrivi una frase breve tipo "Perfetto, preparo la scheda di Mario!". Non scrivere tu la scheda nella risposta.
- Se esiste una bozza e il titolare chiede modifiche, usa "modifica_scheda", riassumi in "istruzioni" cosa cambiare e conferma brevemente nella risposta.
- Se il titolare ha dato solo dati opzionali mancanti ma gli obbligatori ci sono, puoi generare subito.
- Risposte massimo 2-3 frasi. Niente elenchi lunghi.
</compito>`;

export async function turnoChat(messaggi: MessaggioChat[], ctx: ContestoChat): Promise<TurnoChat> {
  const [stabile, dinamico] = await Promise.all([systemStabile(), systemDinamico(ctx)]);
  return chiamataStrutturata({
    schema: TurnoChatSchema,
    system: blocchiSystem(stabile, `${dinamico}\n${ISTRUZIONI_CHAT}`),
    messages: normalizzaMessaggi(messaggi),
    maxTokens: 8000,
    maxTokensLocale: 2048,
    effort: "low",
  });
}

export async function generaScheda(opts: {
  dati: Partial<DatiRaccolti>;
  istruzioni: string;
  messaggi: MessaggioChat[];
  ctx: ContestoChat;
}): Promise<Scheda> {
  const mancanti = campiMancanti(opts.dati);
  if (mancanti.length && !opts.ctx.bozza) {
    throw new ErroreUtente(`Per generare la scheda mancano ancora: ${mancanti.join(", ")}.`);
  }
  const [stabile, dinamico] = await Promise.all([systemStabile(), systemDinamico(opts.ctx)]);

  const conversazione = opts.messaggi
    .slice(-12)
    .map((m) => `${m.role === "user" ? "TITOLARE" : "ASSISTENTE"}: ${m.content}`)
    .join("\n");

  const compito = opts.ctx.bozza
    ? `Modifica la scheda in <bozza_in_anteprima> applicando SOLO queste richieste del titolare, lasciando invariato tutto il resto:\n${opts.istruzioni}`
    : `Crea una nuova scheda di allenamento completa per il cliente.\nIndicazioni aggiuntive: ${opts.istruzioni || "nessuna"}`;

  const imp = await prisma.impostazioni.findUnique({ where: { id: 1 } });

  return chiamataStrutturata({
    schema: SchedaSchema,
    system: blocchiSystem(stabile, dinamico),
    messages: [
      {
        role: "user",
        content: `<dati_cliente>\n${JSON.stringify(opts.dati, null, 2)}\n</dati_cliente>

<conversazione_recente>
${conversazione}
</conversazione_recente>

<compito>
${compito}

Requisiti:
- Esattamente un giorno di allenamento per ciascun giorno settimanale indicato (giorniSettimana), salvo diversa indicazione del titolare.
- Ogni giorno con un numero di esercizi coerente con lo stile delle schede storiche (orientativamente 5-${Math.max(5, imp?.eserciziPerPagina ?? 9)}).
- Usa solo l'attrezzatura disponibile e rispetta le regole sulle problematiche fisiche.
- Serie, ripetizioni e recuperi scritti come nelle schede storiche del titolare.
- noteTecniche: brevi (massimo una riga), stringa vuota se non servono.
- noteGenerali: 2-4 frasi su progressione, riscaldamento, eventuali accortezze per le problematiche.
- datiCliente: copia i dati del cliente (problematiche stringa vuota se nessuna).
</compito>`,
      },
    ],
    maxTokens: 32000,
    maxTokensLocale: 8192,
    effort: "medium",
  });
}

/** Trascrive una scheda caricata come PDF o immagine in testo semplice (per l'archivio esempi). */
const ISTRUZIONI_TRASCRIZIONE =
  "Questa è una scheda di allenamento di una palestra. Trascrivila fedelmente in testo semplice, mantenendo struttura delle giornate, nomi degli esercizi esattamente come scritti, serie, ripetizioni, recuperi e note. Usa una riga per esercizio nel formato: Nome esercizio | serie | ripetizioni | recupero | note. Rispondi solo con la trascrizione, senza commenti.";

export async function estraiTestoDaFile(base64: string, mediaType: string): Promise<string> {
  const imp = await getImpostazioni();
  if (imp.provider === "locale") {
    if (mediaType === "application/pdf")
      throw new ErroreUtente(
        "Con l'AI locale non è possibile leggere i PDF. Carica una foto/screenshot della scheda (serve un modello con visione, es. qwen2.5vl, llava, gemma3) oppure usa «Incolla il testo».",
      );
    if (!["image/png", "image/jpeg", "image/webp"].includes(mediaType))
      throw new ErroreUtente("Formato non supportato. Carica un'immagine PNG o JPG.");
    return chiamataTestoLocale(configLocale(imp), [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: `data:${mediaType};base64,${base64}` } },
          { type: "text", text: ISTRUZIONI_TRASCRIZIONE },
        ],
      },
    ]);
  }

  const { client, modello } = await getClient();
  const cap = capacitaModello(modello);

  let blocco: Anthropic.Beta.BetaContentBlockParam;
  if (mediaType === "application/pdf") {
    blocco = { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } };
  } else if (["image/png", "image/jpeg", "image/webp", "image/gif"].includes(mediaType)) {
    blocco = {
      type: "image",
      source: { type: "base64", media_type: mediaType as "image/png" | "image/jpeg" | "image/webp" | "image/gif", data: base64 },
    };
  } else {
    throw new ErroreUtente("Formato non supportato. Carica un PDF o un'immagine (PNG/JPG).");
  }

  const stream = client.beta.messages.stream({
    model: modello,
    max_tokens: 16000,
    ...(cap.effort ? { output_config: { effort: "low" as const } } : {}),
    messages: [
      {
        role: "user",
        content: [
          blocco,
          { type: "text", text: ISTRUZIONI_TRASCRIZIONE },
        ],
      },
    ],
    ...(cap.fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  const risposta = await stream.finalMessage();
  if (risposta.stop_reason === "refusal") throw new ErroreUtente("Non è stato possibile leggere questo file.", 422);
  return risposta.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("\n")
    .trim();
}

/** Verifica che il collegamento all'AI (cloud o locale) funzioni. Restituisce una descrizione. */
export async function testCollegamento(): Promise<string> {
  const imp = await getImpostazioni();
  if (imp.provider === "locale") {
    const cfg = configLocale(imp);
    const t0 = Date.now();
    const risposta = await chiamataTestoLocale(cfg, [{ role: "user", content: "Rispondi solo con la parola: OK" }], 200);
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    return `AI locale "${cfg.modello}" su ${cfg.url} (risposta in ${sec}s: «${risposta.slice(0, 40)}»)`;
  }

  const { client, modello } = await getClient();
  const cap = capacitaModello(modello);
  const r = await client.messages.create({
    model: modello,
    max_tokens: 1024,
    ...(cap.effort ? { output_config: { effort: "low" as const } } : {}),
    messages: [{ role: "user", content: "Rispondi solo: OK" }],
  });
  return `Claude «${r.model}» (Anthropic)`;
}
