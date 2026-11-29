# Gym Schede AI

Gestionale web per palestre che genera **schede di allenamento in PDF** partendo da una semplice chat con Claude (Anthropic) o con un **LLM locale** (Ollama, LM Studio, llama.cpp…), replicando lo stile, la terminologia e l'impaginazione delle schede storiche del titolare.

## Avvio rapido

Requisiti: **Node.js 22+** (consigliata l'ultima LTS).

Stack: Next.js 16 · React 19 · TypeScript 7 · Tailwind CSS 4 · Prisma 7 (SQLite tramite driver libSQL) · Anthropic SDK · @react-pdf/renderer · Electron 45.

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
  seed.ts              inizializza il DB di sviluppo
desktop/               app Electron (main.cjs) e configurazione installer
src/lib/db/            migrazioni SQL, inizializzazione automatica, dati iniziali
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

## Funzioni principali

- **Home**: schede da rinnovare (con «Rinnova» in un clic), abbonamenti scaduti o in scadenza (con promemoria WhatsApp già scritto), bozze da completare, clienti senza scheda, pagamenti in sospeso.
- **Modelli di scheda** (menu *Modelli*): schede tipo riutilizzabili, senza dati personali. In *Nuova Scheda* → «Parti da un modello»: l'AI lo adatta al cliente oppure si usa così com'è. Si salvano dalla chat o dall'archivio («Salva come modello»).
- **Misure e progressi** (pagina cliente): peso, % massa grassa, circonferenze con data; grafico di una misura alla volta con variazione dalla prima misura; l'AI usa le ultime misure per la progressione.
- **Abbonamenti e pagamenti** (pagina cliente): tipo, scadenza, importo, pagato sì/no, rinnovo in un clic, promemoria WhatsApp (testo in *Impostazioni → Invio e promemoria*).
- **Importa clienti da Excel/CSV** (*Clienti → Importa da Excel*): riconosce le colonne (anche «Nome e cognome», «Data di nascita», «Cellulare»…), anteprima, doppioni saltati.
- **Copia scheda su un altro cliente** dall'archivio, con i dati del nuovo cliente.
- **Privacy / GDPR**: consenso (con data) per i dati sanitari, modulo di informativa da stampare e far firmare (*Impostazioni → Privacy*), esportazione di tutti i dati del cliente, cancellazione completa (anche delle conversazioni). Protezione CSRF sulle API.
- **Backup automatico su cloud** (programma desktop, *Impostazioni → Backup su cloud*): copia giornaliera coerente in una cartella OneDrive / Google Drive / Dropbox, ultime 30 copie.

- **Invio al cliente**: dalla chat o dall'archivio, pulsante *Invia*:
  - **WhatsApp**: apre la chat del cliente con il messaggio già scritto e salva il PDF (in *Documenti\\Schede Palestra*, mostrato nella cartella) pronto da allegare. WhatsApp non permette di allegare file tramite link.
  - **Email**: invia il PDF allegato tramite la tua casella (*Impostazioni → Invio schede*; per Gmail serve una «password per le app»).
- **Libreria esercizi** (*Impostazioni → Libreria esercizi*): nomi ufficiali, gruppo, attrezzo, esecuzione e link video. L'AI usa i nomi esatti (opzione «solo libreria»); l'editor li suggerisce mentre scrivi; nel PDF un **QR code** porta al video.
- **Colonne per i carichi** nel PDF (*Layout PDF*): caselle «Sett.1…Sett.N» accanto a ogni esercizio per annotare i kg; automatiche in base alla durata della scheda.
- **Chat salvata**: conversazioni e bozze restano anche cambiando menu o chiudendo il programma (pulsante *Recenti*).
- **Aggiornamenti automatici** (versione desktop): vedi sotto.

## Affidabilità e prestazioni

`npm run build && npm run test:carico` avvia l'app su un database temporaneo e verifica 300 clienti / 2.400+ schede / 200 conversazioni, traffico concorrente e uno **spegnimento improvviso a metà salvataggi**. Ultimo risultato: 0 errori, 0 schede confermate perse, integrità ok, pagina cliente ~11 ms, elenco clienti ~60 ms, PDF ~0,5 s.

Accorgimenti: salvataggi in transazione, `busy_timeout` SQLite, controllo di integrità a ogni avvio (con proposta di ripristino backup), backup giornaliero + backup «a caldo» coerente (`VACUUM INTO`) dal menu File, copia di sicurezza prima di ogni aggiornamento, schede danneggiate isolate senza bloccare le altre.

## Programma per Windows (.exe)

L'app è disponibile anche come **programma desktop per Windows** con installer `.exe` "a un clic": dentro ci sono già il motore (Node.js di Electron), il server, il database e tutte le dipendenze, quindi **sul PC del cliente non va installato nient'altro**.

### Come ottenere l'installer

Il file `GymSchede-Setup-<versione>.exe` viene compilato automaticamente su Windows da GitHub Actions (`.github/workflows/installer-windows.yml`):

- **ad ogni push**: su GitHub vai in *Actions → Installer Windows*, apri l'ultima esecuzione e scarica `GymSchede-Setup-Windows` dalla sezione *Artifacts* (è uno zip che contiene l'`.exe`);
- **per una versione ufficiale**: su GitHub *Releases → Draft a new release*, scegli un nuovo tag (es. `v1.1`) e premi *Publish*: dopo circa 5 minuti l'installer `GymSchede-Setup-….exe` compare allegato alla release (attenzione: lo zip "Source code" che GitHub aggiunge sempre è il codice sorgente, non il programma);
- **per allegare l'installer a una release già esistente**: *Actions → Installer Windows → Run workflow* e scrivi il nome del tag (es. `V3`);
- **a mano**: *Actions → Installer Windows → Run workflow*.

Da un PC Windows con Node.js lo si può compilare anche in locale con `npm ci` e poi `npm run desktop:exe` (il risultato è in `dist-desktop/`).

### Requisiti del PC

**Windows 10 o Windows 11 a 64 bit.** Il programma usa Electron 45 e Node.js 22, che non funzionano su Windows XP, Vista, 7, 8 o 8.1 (né su Windows a 32 bit): su quei PC l'installer si ferma con un messaggio chiaro invece di installare un programma che non partirebbe. Windows XP non ha più browser moderni né le connessioni sicure (TLS 1.2/1.3) richieste per parlare con l'AI.

### Installazione dal cliente

1. Fai doppio clic su `GymSchede-Setup-x.y.z.exe`: si installa in pochi secondi, senza domande e senza permessi di amministratore, e si apre da solo.
2. Trovi l'icona **Gym Schede** sul desktop e nel menu Start.
3. Al primo avvio il database si crea da solo con i dati di esempio; poi configura l'AI in *Impostazioni → Collegamento AI*.

Il programma non è firmato digitalmente, quindi la prima volta Windows SmartScreen può mostrare «Windows ha protetto il PC»: clicca **Ulteriori informazioni → Esegui comunque**.

### Aggiornamenti automatici

Il programma installato controlla le **Release** di GitHub all'avvio e ogni 4 ore: se trova una versione più recente la scarica in background e chiede «Riavvia e aggiorna» (oppure la installa alla chiusura). Prima di aggiornare salva una copia dei dati. C'è anche *Aiuto → Controlla aggiornamenti…*.

Per pubblicare un aggiornamento: crea una release con un tag **più alto** del precedente (es. `v1` → `v1.1` → `v1.2`): la versione del programma viene presa dal tag e alla release vengono allegati installer, `latest.yml` e `.blockmap` (servono all'aggiornamento).

⚠️ Il programma deve poter leggere le Release senza password: con un repository **privato** gli aggiornamenti automatici non funzionano (serve un repository pubblico, anche solo per le release).

### Dove sono i dati (e perché non si perdono)

| Cosa | Dove |
|---|---|
| Database (clienti, schede, impostazioni, chiave API) | `%APPDATA%\Gym Schede\dati\gym.db` |
| Backup automatici (uno al giorno, ultimi 15) | `%APPDATA%\Gym Schede\dati\backup\` |
| PDF scaricati (cartella proposta) | `Documenti\Schede Palestra\` |
| Log | `%APPDATA%\Gym Schede\log\server.log` |

I dati stanno nella cartella dell'utente, separati dal programma: **restano dopo il riavvio del PC, dopo un aggiornamento** (basta installare sopra il nuovo `.exe`) **e anche dopo la disinstallazione**. Le nuove versioni aggiornano lo schema del database da sole all'avvio (`src/lib/db/migrazioni.ts`).

Dal menu **File** si può salvare un backup su chiavetta, ripristinarne uno e aprire le cartelle dei dati e dei PDF.

### Come funziona

- `desktop/main.cjs` (Electron) mostra una schermata di avvio, avvia il server Next.js "standalone" con il Node.js interno di Electron, solo su `127.0.0.1` (non è raggiungibile da altri PC), e apre la finestra. Alla chiusura ferma il server.
- `scripts/prepara-desktop.mjs` crea il server autonomo (`.next/standalone`) con file statici, client Prisma, driver nativo libSQL (N-API: funziona anche dentro Electron) e font PDF.
- `desktop/electron-builder.yml` crea l'installer NSIS (un clic, per utente).
- Un'unica istanza: se si riapre l'icona si torna alla finestra già aperta.
- L'AI locale funziona anche qui: con Ollama/LM Studio sullo stesso PC basta l'indirizzo `localhost`.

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

### Database e Prisma 7

- L'indirizzo del database per i comandi Prisma è in `prisma.config.ts`; l'app crea il client in `src/lib/db/client.ts` con l'adapter **libSQL** (`DATABASE_URL`, predefinito `file:./prisma/dev.db`, relativo alla cartella del progetto).
- Lo schema si crea e si aggiorna da solo all'avvio dell'app (`src/instrumentation.ts` → `src/lib/db/inizializza.ts`): non serve `prisma db push`.

## Script

| Comando | Descrizione |
|---|---|
| `npm run dev` | sviluppo |
| `npm run build` / `npm start` | build e avvio di produzione |
| `npm run setup` | crea/aggiorna il DB (migrazioni) e inserisce i dati iniziali (idempotente) |
| `npm run desktop:avvia` | prova l'app desktop (Electron) sul proprio PC |
| `npm run desktop:exe` | crea l'installer Windows in `dist-desktop/` (da eseguire su Windows) |
| `npm run db:reset` | **cancella** il DB e lo ricrea con i dati iniziali |
| `npm run lint` | controllo dei tipi TypeScript |

## Note

- La chiave API salvata nelle Impostazioni ha la precedenza su quella in `.env` ed è conservata in chiaro nel database locale SQLite: tieni il file `prisma/dev.db` al sicuro.
- Errori (chiave mancante o errata, credito esaurito, rete assente, sovraccarico) vengono mostrati con messaggi in italiano.
