/**
 * Test di carico e affidabilità del gestionale.
 *
 *   npm run build && npm run test:carico
 *
 * Avvia l'app su un database temporaneo (i dati veri non vengono toccati) e:
 *  1. crea 300 clienti e 2400 schede (8 per cliente) tramite le stesse API usate dalle pagine;
 *  2. crea 200 conversazioni e simula salvataggi automatici concorrenti;
 *  3. misura i tempi di lettura: elenco clienti, ricerca, pagina cliente, PDF, conversazioni;
 *  4. esegue traffico misto con 20 richieste in parallelo;
 *  5. spegne il server di colpo (come una mancanza di corrente) durante una raffica di salvataggi,
 *     lo riavvia e verifica che il database sia integro e che nessuna scheda confermata sia persa;
 *  6. verifica che ogni scheda sia leggibile.
 * Termina con codice 1 se qualcosa non va o se i tempi superano le soglie.
 *
 * Opzioni (variabili d'ambiente): CLIENTI=300 SCHEDE_PER_CLIENTE=8 PORTA=3999
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const N_CLIENTI = Number(process.env.CLIENTI ?? 300);
const PER_CLIENTE = Number(process.env.SCHEDE_PER_CLIENTE ?? 8);
const PORTA = Number(process.env.PORTA ?? 3999);
const BASE = `http://127.0.0.1:${PORTA}`;
const cartella = fs.mkdtempSync(path.join(os.tmpdir(), "gym-carico-"));
const fileDb = path.join(cartella, "carico.db");

// Soglie (ms, 95° percentile) oltre le quali il test fallisce
const SOGLIE = { "pagina Home": 800, "importa 500 clienti": 5000, "salva misura": 400, "elenco clienti": 800, "ricerca cliente": 400, "pagina cliente": 400, "PDF scheda": 2500, "salva scheda": 600, "elenco conversazioni": 400, "salvataggio automatico": 400 };

const tempi = {};
const errori = [];
let server = null;

/* ------------------------------- utilità -------------------------------- */

function avviaServer() {
  const bin = path.join(root, "node_modules", "next", "dist", "bin", "next");
  server = spawn(process.execPath, [bin, "start", "-p", String(PORTA), "-H", "127.0.0.1"], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: `file:${fileDb}`, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  server.log = () => log;
  return attendi();
}

async function attendi() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${BASE}/api/sistema/stato`);
      if (r.ok) return r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Il server non è partito.\n${server?.log?.()}`);
}

function fermaServerDiColpo() {
  return new Promise((ok) => {
    if (!server) return ok();
    server.once("exit", () => ok());
    server.kill("SIGKILL");
  });
}

async function chiama(nome, metodo, url, corpo) {
  const t0 = performance.now();
  try {
    const r = await fetch(BASE + url, {
      method: metodo,
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const tipo = r.headers.get("content-type") ?? "";
    const dati = tipo.includes("json") ? await r.json() : await r.arrayBuffer();
    (tempi[nome] ??= []).push(performance.now() - t0);
    if (!r.ok) throw new Error(`${r.status} ${JSON.stringify(dati).slice(0, 200)}`);
    return dati;
  } catch (e) {
    errori.push(`${nome} ${metodo} ${url}: ${e.message}`);
    return null;
  }
}

/** Esegue i compiti con al massimo `n` richieste contemporanee. */
async function inParallelo(compiti, n) {
  const risultati = new Array(compiti.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, compiti.length) }, async () => {
      while (i < compiti.length) {
        const k = i++;
        risultati[k] = await compiti[k]();
      }
    }),
  );
  return risultati;
}

const perc = (v, p) => {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const caso = (a) => a[Math.floor(Math.random() * a.length)];

/* --------------------------- dati realistici ---------------------------- */

const NOMI = ["Mario", "Giulia", "Luca", "Anna", "Marco", "Sara", "Paolo", "Elena", "Andrea", "Chiara", "Giorgio", "Francesca", "Davide", "Martina", "Stefano"];
const COGNOMI = ["Rossi", "Bianchi", "Verdi", "Russo", "Ferrari", "Esposito", "Romano", "Colombo", "Ricci", "Marino", "Greco", "Bruno", "Gallo", "Conti", "De Luca"];
const ESERCIZI = ["Panca piana bilanciere", "Lat machine avanti", "Squat bilanciere", "Leg press 45°", "Alzate laterali manubri", "Curl manubri alternato", "Push down corda", "Plank", "Rematore manubrio", "Leg curl sdraiato", "Hip thrust bilanciere", "Crunch al cavo"];
const OBIETTIVI = ["Dimagrimento", "Ipertrofia", "Ricomposizione", "Tonificazione", "Forza"];

function scheda(nome, cognome, k) {
  const giorni = 3 + (k % 3);
  return {
    datiCliente: { nome, cognome, eta: 20 + (k % 40), altezza: 160 + (k % 30), peso: 55 + (k % 40), obiettivo: caso(OBIETTIVI), giorniSettimana: giorni, problematiche: k % 4 === 0 ? "Lombalgia" : "" },
    titoloScheda: `Scheda ${k + 1} – ${caso(OBIETTIVI)}`,
    durataSettimane: 4 + (k % 3),
    noteGenerali: "Riscaldamento 10' e progressione dei carichi settimana dopo settimana. ".repeat(2),
    giorniAllenamento: Array.from({ length: giorni }, (_, g) => ({
      nomeGiorno: `Giorno ${String.fromCharCode(65 + g)}`,
      focusMuscolare: "Petto - Dorso - Gambe",
      esercizi: Array.from({ length: 6 + (g % 3) }, (_, e) => ({
        nome: ESERCIZI[(g * 3 + e) % ESERCIZI.length],
        serie: String(3 + (e % 2)),
        ripetizioni: e % 2 ? "8-10" : "12",
        recupero: e % 2 ? "90\"" : "60\"",
        noteTecniche: e % 3 === 0 ? "Scendi controllato, schiena neutra" : "",
      })),
    })),
  };
}

/* --------------------------------- test --------------------------------- */

async function main() {
  console.log(`Database temporaneo: ${fileDb}`);
  if (!fs.existsSync(path.join(root, ".next", "BUILD_ID"))) throw new Error("Esegui prima: npm run build");
  await avviaServer();

  // 1. Clienti e schede
  console.log(`▶ Creo ${N_CLIENTI} clienti e ${N_CLIENTI * PER_CLIENTE} schede…`);
  const t1 = performance.now();
  const clienti = (
    await inParallelo(
      Array.from({ length: N_CLIENTI }, (_, i) => () =>
        chiama("crea cliente", "POST", "/api/clienti", { nome: NOMI[i % NOMI.length], cognome: `${COGNOMI[i % COGNOMI.length]} ${i}`, eta: 30, giorniSettimana: 3, telefono: `333${String(i).padStart(7, "0")}` }),
      ),
      8,
    )
  ).filter(Boolean);
  const schedeConfermate = [];
  await inParallelo(
    clienti.flatMap((c) =>
      Array.from({ length: PER_CLIENTE }, (_, k) => async () => {
        const r = await chiama("salva scheda", "POST", "/api/schede", { scheda: scheda(c.nome, c.cognome, k), clienteId: c.id });
        if (r) schedeConfermate.push(r.id);
      }),
    ),
    8,
  );
  console.log(`  fatto in ${((performance.now() - t1) / 1000).toFixed(1)} s`);

  // 1b. Misure (4 per cliente) e abbonamenti (2 per cliente)
  console.log("▶ Aggiungo misure e abbonamenti…");
  await inParallelo(
    clienti.flatMap((c, i) =>
      Array.from({ length: 4 }, (_, k) => () =>
        chiama("salva misura", "POST", `/api/clienti/${c.id}/misure`, { data: `2026-0${k + 5}-15`, peso: 70 + (i % 20) - k, grasso: 20 + (i % 10) - k / 2, vita: 85 + (i % 15) - k }),
      ),
    ),
    8,
  );
  await inParallelo(
    clienti.flatMap((c, i) => [
      () => chiama("salva abbonamento", "POST", `/api/clienti/${c.id}/abbonamenti`, { tipo: "Mensile", inizio: "2026-09-01", scadenza: "2026-09-30", pagato: true }),
      () => chiama("salva abbonamento", "POST", `/api/clienti/${c.id}/abbonamenti`, { tipo: "Trimestrale", inizio: "2026-10-01", scadenza: `2026-12-${String(1 + (i % 28)).padStart(2, "0")}`, pagato: i % 3 !== 0 }),
    ]),
    8,
  );

  // 1c. Importazione di 500 clienti da file (con 50 doppioni)
  console.log("▶ Importo 500 clienti da un file CSV…");
  const csv = "Nome;Cognome;Telefono;Email;Età\n" + Array.from({ length: 500 }, (_, i) => `Import${i % 450};Prova;340${String(i).padStart(7, "0")};imp${i}@example.com;${20 + (i % 50)}`).join("\n");
  const fd = new FormData();
  fd.append("file", new Blob([csv], { type: "text/csv" }), "clienti.csv");
  const t0 = performance.now();
  const anteprima = await (await fetch(`${BASE}/api/clienti/importa`, { method: "POST", body: fd })).json();
  const imp = await chiama("importa 500 clienti", "POST", "/api/clienti/importa", { righe: anteprima.righe.map(({ giaPresente, ...r }) => r) });
  (tempi["importa 500 clienti"] ??= []).push(performance.now() - t0);
  if (imp?.importati !== 450) errori.push(`importazione: attesi 450 nuovi, importati ${imp?.importati}`);

  // 2. Conversazioni e salvataggi automatici concorrenti
  console.log("▶ Creo 200 conversazioni e 400 salvataggi automatici in parallelo…");
  const conv = (
    await inParallelo(
      Array.from({ length: 200 }, (_, i) => () =>
        chiama("crea conversazione", "POST", "/api/conversazioni", { messaggi: [{ role: "user", content: `Cliente ${i}, 30 anni` }], datiRaccolti: { nome: `Cliente ${i}` }, bozza: scheda("Cliente", String(i), i) }),
      ),
      8,
    )
  ).filter(Boolean);
  await inParallelo(
    Array.from({ length: 400 }, (_, i) => () =>
      chiama("salvataggio automatico", "PUT", `/api/conversazioni/${conv[i % 10].id}`, { messaggi: [{ role: "user", content: `modifica ${i}` }], bozza: scheda("Cliente", String(i), i) }),
    ),
    20,
  );

  // 3. Letture
  console.log("▶ Misuro le letture…");
  await inParallelo(Array.from({ length: 20 }, () => () => chiama("elenco clienti", "GET", "/api/clienti")), 2);
  await inParallelo(Array.from({ length: 60 }, (_, i) => () => chiama("ricerca cliente", "GET", `/api/clienti?q=${encodeURIComponent(COGNOMI[i % COGNOMI.length].slice(0, 4))}`)), 4);
  await inParallelo(Array.from({ length: 150 }, () => () => chiama("pagina cliente", "GET", `/api/clienti/${caso(clienti).id}`)), 4);
  await inParallelo(Array.from({ length: 60 }, () => () => chiama("PDF scheda", "GET", `/api/schede/${caso(schedeConfermate)}/pdf`)), 4);
  await inParallelo(Array.from({ length: 30 }, () => () => chiama("elenco conversazioni", "GET", "/api/conversazioni")), 3);
  await inParallelo(Array.from({ length: 20 }, () => () => chiama("libreria esercizi", "GET", "/api/esercizi")), 3);
  await inParallelo(Array.from({ length: 20 }, () => () => chiama("pagina Home", "GET", "/api/dashboard")), 2);

  // 4. Traffico misto
  console.log("▶ Traffico misto: 300 richieste, 20 alla volta…");
  await inParallelo(
    Array.from({ length: 300 }, (_, i) => () => {
      const c = caso(clienti);
      switch (i % 5) {
        case 0: return chiama("misto: elenco", "GET", "/api/clienti");
        case 1: return chiama("misto: cliente", "GET", `/api/clienti/${c.id}`);
        case 2: return chiama("misto: salva scheda", "POST", "/api/schede", { scheda: scheda(c.nome, c.cognome, i), clienteId: c.id }).then((r) => r && schedeConfermate.push(r.id));
        case 3: return i % 2 ? chiama("misto: note", "PATCH", `/api/schede/${caso(schedeConfermate)}`, { noteInterne: `nota ${i}` }) : chiama("misto: Home", "GET", "/api/dashboard");
        default: return chiama("misto: autosave", "PUT", `/api/conversazioni/${caso(conv).id}`, { messaggi: [{ role: "user", content: `m ${i}` }] });
      }
    }),
    20,
  );

  // 5. Spegnimento improvviso durante una raffica di salvataggi
  console.log("▶ Spengo il server di colpo durante una raffica di 1500 salvataggi…");
  const prima = schedeConfermate.length;
  const DURANTE = 1500;
  let fallite = 0;
  const raffica = inParallelo(
    Array.from({ length: DURANTE }, (_, i) => async () => {
      const c = caso(clienti);
      try {
        const r = await fetch(`${BASE}/api/schede`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scheda: scheda(c.nome, c.cognome, i), clienteId: c.id }) });
        if (r.ok) schedeConfermate.push((await r.json()).id);
        else fallite++;
      } catch {
        fallite++; // atteso: il server viene ucciso
      }
    }),
    10,
  );
  await new Promise((r) => setTimeout(r, 1200));
  await fermaServerDiColpo();
  await raffica;
  const confermateDuranteCrash = schedeConfermate.length - prima;
  if (fallite === 0) errori.push("lo spegnimento è avvenuto dopo la fine della raffica: test dello spegnimento non significativo");
  const stato = await avviaServer();

  // 6. Verifiche finali
  console.log("▶ Verifico integrità e completezza dei dati…");
  const integrita = stato.integrita;
  const perdute = [];
  for (const id of schedeConfermate) {
    const r = await fetch(`${BASE}/api/schede/${id}`);
    if (!r.ok) perdute.push(id);
  }
  let danneggiate = 0;
  await inParallelo(
    clienti.map((c) => async () => {
      const d = await chiama("verifica cliente", "GET", `/api/clienti/${c.id}`);
      danneggiate += d?.schede?.filter((s) => s.danneggiata).length ?? 0;
    }),
    8,
  );
  const dimensione = fs.statSync(fileDb).size;
  await fermaServerDiColpo();

  /* -------------------------------- report -------------------------------- */
  console.log("\n================ RISULTATI ================");
  console.log(`Clienti: ${stato.clienti} · Schede: ${stato.schede} · Conversazioni: ${stato.conversazioni}`);
  console.log(`Dimensione database: ${(dimensione / 1024 / 1024).toFixed(1)} MB`);
  console.log(`Integrità dopo lo spegnimento improvviso: ${integrita}`);
  console.log(`Spegnimento improvviso: ${confermateDuranteCrash} schede confermate prima dello stop, ${fallite} interrotte — confermate ma perse: ${perdute.length}`);
  console.log(`Schede illeggibili: ${danneggiate}`);
  console.log("\nOperazione                  n     p50 ms   p95 ms   max ms");
  const lento = [];
  for (const [nome, v] of Object.entries(tempi)) {
    const p95 = perc(v, 95);
    console.log(`${nome.padEnd(26)} ${String(v.length).padStart(4)} ${perc(v, 50).toFixed(0).padStart(8)} ${p95.toFixed(0).padStart(8)} ${Math.max(...v).toFixed(0).padStart(8)}`);
    if (SOGLIE[nome] && p95 > SOGLIE[nome]) lento.push(`${nome}: p95 ${p95.toFixed(0)} ms > soglia ${SOGLIE[nome]} ms`);
  }
  console.log(`\nErrori: ${errori.length}`);
  for (const e of errori.slice(0, 10)) console.log("  - " + e);

  const problemi = [
    ...(integrita !== "ok" ? [`integrità database: ${integrita}`] : []),
    ...(perdute.length ? [`${perdute.length} schede confermate sono andate perse`] : []),
    ...(danneggiate ? [`${danneggiate} schede illeggibili`] : []),
    ...(errori.length ? [`${errori.length} richieste fallite`] : []),
    ...lento,
  ];
  console.log(problemi.length ? `\n❌ TEST FALLITO:\n  - ${problemi.join("\n  - ")}` : "\n✅ TEST SUPERATO");
  fs.rmSync(cartella, { recursive: true, force: true });
  process.exit(problemi.length ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await fermaServerDiColpo();
  fs.rmSync(cartella, { recursive: true, force: true });
  process.exit(1);
});
