# Gym Schede AI

Gestionale web per palestre che genera **schede di allenamento in PDF** partendo da una semplice chat con Claude (Anthropic), replicando lo stile, la terminologia e l'impaginazione delle schede storiche del titolare.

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
