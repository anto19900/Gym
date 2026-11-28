# Gym Schede AI

Gestionale web per palestre che genera **schede di allenamento in PDF** partendo da una semplice chat con Claude (Anthropic) o con un **LLM locale** (Ollama, LM Studio, llama.cpp…), replicando lo stile, la terminologia e l'impaginazione delle schede storiche del titolare.

## Avvio rapido

Requisiti: **Node.js 20+**.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run setup
```

```bash
npm run dev
```

Apri <http://localhost:3000>, vai su **Impostazioni → Collegamento AI** e incolla la tua chiave API Anthropic (oppure mettila in `.env` come `ANTHROPIC_API_KEY`). Premi **Prova il collegamento** per verificarla.

`npm run setup` crea il database SQLite (`prisma/dev.db`) e lo popola con: 40 attrezzi da sala pesi, metodologia e regole d'esempio, 1 scheda storica nel knowledge base e 2 clienti con storico (Mario Rossi, Giulia Bianchi).

Produzione: `npm run build && npm start`.

## Le 3 sezioni

| Sezione | Cosa fa |
|---|---|
| **Nuova Scheda** | Chat guidata. Il titolare scrive i dati del cliente anche in un unico messaggio; Claude chiede solo ciò che manca. Si può scegliere un cliente esistente dal menu in alto (precarica anagrafica, infortuni e ultima scheda per una progressione coerente). Quando i dati sono completi compare **Genera Scheda PDF**; l'anteprima a destra è modificabile cliccando sui testi, e si possono chiedere modifiche in chat. **Salva e Scarica PDF** salva nello storico e scarica il file. |
| **Clienti e Archivio** | Ricerca per nome/cognome, anagrafica modificabile, cronologia schede (dalla più recente) con *Visualizza/Scarica PDF*, *Duplica e Rinnova* (apre la chat già istruita per il mesociclo successivo) e note interne. |
| **Impostazioni** | Chiave API e modello · Inventario attrezzi (aggiungi/elimina/attiva-disattiva) · Metodologia, regole per problematiche, tono · Schede esempio (testo incollato o PDF/foto trascritti da Claude) · Layout PDF (logo, intestazione, colori, piè di pagina, note riscaldamento, esercizi per pagina). |

## Architettura

```
prisma/
  schema.prisma        Cliente, Scheda, Attrezzo, SchedaEsempio, Impostazioni
  seed.ts              dati iniziali
src/lib/
  scheda-schema.ts     schemi Zod: Scheda (contratto AI ↔ DB ↔ PDF) e TurnoChat
  ai.ts                prompt, chiamate a Claude con structured outputs
  anthropic.ts         client, capacità del modello, errori tradotti in italiano
  pdf/SchedaPdf.tsx    template @react-pdf/renderer (impaginazione per pagina)
src/app/api/           chat, clienti, schede (+pdf), pdf/anteprima, impostazioni, attrezzi, esempi
src/app/               pagine: nuova-scheda, clienti, clienti/[id], impostazioni
```

### Come funziona la generazione

1. **Turno di chat** (`/api/chat`): Claude riceve system prompt con metodologia, attrezzi *attivi*, schede esempio (parte stabile, in **prompt cache**) e il contesto variabile (cliente in archivio, ultima scheda, scheda da rinnovare, bozza corrente). Risponde con un oggetto `TurnoChat` validato (structured outputs + Zod): messaggio, dati del cliente raccolti, azione (`chiedi_info` / `genera_scheda` / `modifica_scheda`).
2. **Generazione**: se l'azione lo richiede e i dati obbligatori (nome, cognome, età, obiettivo, giorni) ci sono, una seconda chiamata in streaming produce la `Scheda` con lo schema rigido `datiCliente`, `titoloScheda`, `durataSettimane`, `noteGenerali`, `giorniAllenamento[{ nomeGiorno, focusMuscolare, esercizi[{ nome, serie, ripetizioni, recupero, noteTecniche }] }]`. L'output viene validato di nuovo con Zod lato server: il PDF riceve sempre dati nella forma attesa.
3. **PDF**: `@react-pdf/renderer` genera un PDF vettoriale A4 con i colori, il logo e i testi delle impostazioni, distribuendo le giornate rispettando il massimo di esercizi per pagina.

### Modello

Predefinito: `claude-sonnet-5-5` (l'ultimo Sonnet). Si cambia da Impostazioni (suggeriti anche `claude-opus-5-5` per la massima qualità e `claude-haiku-5-5` per il minimo costo) o con `ANTHROPIC_MODEL` in `.env`. È possibile scrivere qualsiasi ID di modello Claude.

Sui modelli che lo supportano l'app attiva il **fallback lato server** (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`): se il modello rifiuta una richiesta per i filtri di sicurezza, l'API la ripete automaticamente su un modello alternativo.

## AI locale (Ollama, LM Studio, llama.cpp…)

Oltre a Claude, l'app può usare un modello che gira sul tuo computer, tramite qualsiasi server con API **compatibile OpenAI** (`/v1/chat/completions`).

1. Avvia il server locale, ad esempio con Ollama:
   ```bash
   ollama pull qwen2.5:14b
   ```
   ```bash
   OLLAMA_CONTEXT_LENGTH=16384 ollama serve
   ```
   (il contesto predefinito di Ollama è troppo piccolo per metodologia + attrezzi + schede esempio; in LM Studio imposta *Context Length* ≥ 16384)
2. In **Impostazioni → Collegamento AI** scegli **AI locale**, clicca il preset del tuo programma (Ollama `:11434`, LM Studio `:1234`, llama.cpp `:8080`, vLLM `:8000`), premi **Cerca modelli**, scegli il modello e **Salva**.
3. Premi **Prova il collegamento**.

In alternativa puoi impostare `LOCAL_LLM_URL`, `LOCAL_LLM_MODEL` e `LOCAL_LLM_API_KEY` in `.env` (i valori salvati nelle Impostazioni hanno la precedenza).

Come vengono gestiti i limiti dei modelli locali (`src/lib/llm-locale.ts`):
- l'output strutturato viene chiesto con `response_format: json_schema`; se il server non lo supporta si ripiega automaticamente su `json_object` e poi sul solo prompt (la modalità che funziona viene ricordata);
- la risposta viene ripulita da ragionamenti `<think>…</think>` e blocchi ```` ```json ````, poi validata con lo stesso schema Zod usato per Claude;
- se il JSON non è valido, il modello riceve gli errori e ha un secondo tentativo;
- le chiamate sono in streaming con timeout di 15 minuti, per i modelli lenti su CPU;
- errori chiari in italiano per server spento, modello non installato (con il comando `ollama pull` da eseguire), risposta troncata.

Limiti: la lettura delle schede esempio da **PDF** richiede Claude; con l'AI locale si può caricare una **foto** (serve un modello con visione, es. `qwen2.5vl`, `gemma3`) o incollare il testo. Modelli consigliati: Qwen 2.5/3 da 14B in su, Mistral Small, Llama 3.1 8B+, Gemma 3 12B+; i modelli molto piccoli (≤ 3B) faticano a rispettare lo schema.

L'app chiama il server locale **dal lato server** (Next.js): l'indirizzo `localhost` si riferisce quindi al computer su cui gira l'app. Se l'app e il modello sono su macchine diverse, usa l'IP della macchina con il modello (es. `http://192.168.1.20:11434/v1`, con Ollama avviato con `OLLAMA_HOST=0.0.0.0`).

## Script

| Comando | Descrizione |
|---|---|
| `npm run dev` | sviluppo |
| `npm run build` / `npm start` | build e avvio di produzione |
| `npm run setup` | crea il DB e inserisce i dati iniziali (idempotente) |
| `npm run db:reset` | **cancella** il DB e lo ricrea con i dati iniziali |
| `npm run lint` | controllo dei tipi TypeScript |

## Note

- La chiave API salvata nelle Impostazioni ha la precedenza su quella in `.env` ed è conservata in chiaro nel database locale SQLite: tieni il file `prisma/dev.db` al sicuro.
- Errori (chiave mancante o errata, credito esaurito, rete assente, sovraccarico) vengono mostrati con messaggi in italiano.
