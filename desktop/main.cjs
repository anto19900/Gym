/**
 * Gym Schede — applicazione desktop (Electron).
 *
 * Avvia il server Next.js incluso nell'installer (cartella "server") usando il Node.js
 * interno di Electron, con il database SQLite salvato nella cartella dati dell'utente
 * (%APPDATA%\Gym Schede\dati). Così:
 *  - non serve installare Node, database o altro: è tutto dentro l'installer;
 *  - i dati restano dopo il riavvio del PC e dopo gli aggiornamenti del programma;
 *  - disinstallando il programma i dati NON vengono cancellati.
 */
const { app, BrowserWindow, Menu, dialog, shell, session, ipcMain } = require("electron");
const crypto = require("node:crypto");
const { fork } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const http = require("node:http");

app.setName("Gym Schede");
if (process.platform === "win32") app.setAppUserModelId("it.gymschede.app");

// Un'unica istanza: se si riapre l'icona, si porta in primo piano la finestra esistente.
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const DIR_DATI = path.join(app.getPath("userData"), "dati");
const FILE_DB = path.join(DIR_DATI, "gym.db");
const DIR_BACKUP = path.join(DIR_DATI, "backup");
const DIR_LOG = path.join(app.getPath("userData"), "log");
const DIR_SERVER = app.isPackaged ? path.join(process.resourcesPath, "standalone") : path.join(__dirname, "..", ".next", "standalone");

let finestra = null;
let splash = null;
let server = null;
let porta = 0;
let inUscita = false;
// Codice segreto per le funzioni riservate al programma desktop (es. backup a caldo)
const TOKEN = crypto.randomBytes(24).toString("hex");

for (const d of [DIR_DATI, DIR_BACKUP, DIR_LOG]) fs.mkdirSync(d, { recursive: true });
const log = fs.createWriteStream(path.join(DIR_LOG, "server.log"), { flags: "a" });
const scriviLog = (m) => log.write(`[${new Date().toISOString()}] ${m}\n`);

/* ----------------------------- Backup automatico ---------------------------- */

/** All'avvio salva una copia del database (una al giorno, tiene le ultime 15). */
function backupAutomatico() {
  if (!fs.existsSync(FILE_DB)) return;
  const oggi = new Date().toISOString().slice(0, 10);
  const dest = path.join(DIR_BACKUP, `gym-${oggi}.db`);
  if (!fs.existsSync(dest)) fs.copyFileSync(FILE_DB, dest);
  const vecchi = fs
    .readdirSync(DIR_BACKUP)
    .filter((f) => /^gym-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort()
    .reverse()
    .slice(15);
  for (const f of vecchi) fs.rmSync(path.join(DIR_BACKUP, f), { force: true });
}

/* --------------------------------- Server --------------------------------- */

function portaLibera(p) {
  return new Promise((ok) => {
    const s = net.createServer();
    s.once("error", () => ok(false));
    s.once("listening", () => s.close(() => ok(true)));
    s.listen(p, "127.0.0.1");
  });
}

async function trovaPorta() {
  // Porta fissa preferita (così l'indirizzo resta uguale tra un avvio e l'altro)
  for (let p = 37410; p < 37430; p++) if (await portaLibera(p)) return p;
  return new Promise((ok) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => ok(p));
    });
  });
}

function avviaServer() {
  const script = path.join(DIR_SERVER, "server.js");
  if (!fs.existsSync(script)) throw new Error(`File del server non trovato: ${script}`);
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1", // usa Electron come Node.js
    NODE_ENV: "production",
    PORT: String(porta),
    HOSTNAME: "127.0.0.1", // raggiungibile solo da questo PC
    DATABASE_URL: `file:${FILE_DB.replace(/\\/g, "/")}`,
    NEXT_TELEMETRY_DISABLED: "1",
    GYM_DESKTOP: "1",
    GYM_TOKEN: TOKEN,
    GYM_BACKUP_DIR: DIR_BACKUP,
  };
  server = fork(script, [], { cwd: DIR_SERVER, env, stdio: ["ignore", "pipe", "pipe", "ipc"] });
  server.stdout.on("data", (d) => log.write(d));
  server.stderr.on("data", (d) => log.write(d));
  server.on("exit", (code) => {
    scriviLog(`server terminato (codice ${code})`);
    server = null;
    if (!inUscita) {
      dialog.showErrorBox("Gym Schede", `Il motore del programma si è fermato inaspettatamente.\nRiavvia Gym Schede.\n\nDettagli nel file:\n${path.join(DIR_LOG, "server.log")}`);
      app.quit();
    }
  });
}

function fermaServer() {
  return new Promise((ok) => {
    if (!server) return ok();
    const s = server;
    s.once("exit", () => ok());
    s.kill();
    setTimeout(() => {
      try {
        s.kill("SIGKILL");
      } catch {}
      ok();
    }, 5000);
  });
}

function attendiServer(timeoutMs = 90_000) {
  const inizio = Date.now();
  return new Promise((ok, ko) => {
    const prova = () => {
      const req = http.get({ host: "127.0.0.1", port: porta, path: "/api/impostazioni", timeout: 3000 }, (res) => {
        res.resume();
        if (res.statusCode === 200) return ok();
        riprova();
      });
      req.on("error", riprova);
      req.on("timeout", () => req.destroy());
    };
    const riprova = () => {
      if (Date.now() - inizio > timeoutMs) return ko(new Error("Il server non risponde"));
      setTimeout(prova, 400);
    };
    prova();
  });
}

/* -------------------------------- Finestre -------------------------------- */

const HTML_SPLASH = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
font-family:Segoe UI,system-ui,sans-serif;background:#0f172a;color:#fff;-webkit-app-region:drag}
.logo{width:72px;height:72px;border-radius:18px;background:#e11d48;display:flex;align-items:center;justify-content:center;font-size:40px}
h1{margin:18px 0 6px;font-size:22px}p{margin:0;color:#94a3b8;font-size:14px}
.bar{margin-top:22px;width:180px;height:4px;border-radius:4px;background:#1e293b;overflow:hidden}
.bar i{display:block;height:100%;width:40%;background:#e11d48;animation:a 1.1s infinite ease-in-out}
@keyframes a{0%{margin-left:-40%}100%{margin-left:100%}}</style>
<div class="logo">🏋️</div><h1>Gym Schede</h1><p>Avvio in corso…</p><div class="bar"><i></i></div>`;

function mostraSplash() {
  splash = new BrowserWindow({ width: 380, height: 280, frame: false, resizable: false, show: true, backgroundColor: "#0f172a" });
  splash.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(HTML_SPLASH)}`);
}

function creaFinestra() {
  const base = `http://127.0.0.1:${porta}`;
  finestra = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 680,
    show: false,
    title: "Gym Schede",
    backgroundColor: "#f8fafc",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      plugins: true, // visualizzatore PDF
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  // Link esterni (es. console.anthropic.com) nel browser; anteprime PDF in una nuova finestra.
  finestra.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("blob:") || url.startsWith(base)) {
      return { action: "allow", overrideBrowserWindowOptions: { width: 1000, height: 900, autoHideMenuBar: true, webPreferences: { plugins: true } } };
    }
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  finestra.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(base)) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });

  finestra.loadURL(`${base}/`);
  finestra.once("ready-to-show", () => {
    splash?.destroy();
    splash = null;
    finestra.maximize();
    finestra.show();
  });
  finestra.on("closed", () => (finestra = null));
}

/* I PDF scaricati vanno in Documenti\Schede Palestra (proposto nella finestra "Salva"). */
function configuraDownload() {
  const cartella = path.join(app.getPath("documents"), "Schede Palestra");
  session.defaultSession.on("will-download", (_e, item) => {
    fs.mkdirSync(cartella, { recursive: true });
    item.setSaveDialogOptions({
      title: "Salva la scheda",
      defaultPath: path.join(cartella, item.getFilename()),
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
  });
}

/* ---------------------------- Backup e ripristino --------------------------- */

async function salvaBackup() {
  const { canceled, filePath } = await dialog.showSaveDialog(finestra, {
    title: "Salva una copia dei dati",
    defaultPath: path.join(app.getPath("documents"), `GymSchede-backup-${new Date().toISOString().slice(0, 10)}.db`),
    filters: [{ name: "Backup Gym Schede", extensions: ["db"] }],
  });
  if (canceled || !filePath) return;
  try {
    const copia = await copiaCoerente();
    fs.copyFileSync(copia, filePath);
    dialog.showMessageBox(finestra, { type: "info", message: "Backup salvato", detail: filePath });
  } catch (e) {
    dialog.showErrorBox("Backup non riuscito", String(e?.message ?? e));
  }
}

/** Copia coerente del database anche a programma aperto (VACUUM INTO eseguito dal server). */
async function copiaCoerente() {
  try {
    const res = await fetch(`http://127.0.0.1:${porta}/api/sistema/backup`, { method: "POST", headers: { "x-gym-token": TOKEN } });
    if (res.ok) {
      const { file } = await res.json();
      if (file && fs.existsSync(file)) return file;
    }
  } catch (e) {
    scriviLog(`backup a caldo non riuscito, uso copia del file: ${e}`);
  }
  return FILE_DB;
}

async function ripristinaBackup() {
  const { canceled, filePaths } = await dialog.showOpenDialog(finestra, {
    title: "Scegli il backup da ripristinare",
    defaultPath: DIR_BACKUP,
    filters: [{ name: "Backup Gym Schede", extensions: ["db"] }],
    properties: ["openFile"],
  });
  if (canceled || !filePaths[0]) return;
  const { response } = await dialog.showMessageBox(finestra, {
    type: "warning",
    buttons: ["Ripristina", "Annulla"],
    defaultId: 1,
    cancelId: 1,
    message: "Ripristinare questo backup?",
    detail: "I dati attuali verranno sostituiti. Prima del ripristino ne verrà salvata comunque una copia nella cartella dei backup.",
  });
  if (response !== 0) return;
  inUscita = true;
  await fermaServer();
  fs.copyFileSync(FILE_DB, path.join(DIR_BACKUP, `prima-del-ripristino-${Date.now()}.db`));
  fs.copyFileSync(filePaths[0], FILE_DB);
  app.relaunch();
  app.exit(0);
}

function creaMenu() {
  const menu = Menu.buildFromTemplate([
    {
      label: "File",
      submenu: [
        { label: "Salva backup dei dati…", click: salvaBackup },
        { label: "Ripristina un backup…", click: ripristinaBackup },
        { type: "separator" },
        { label: "Apri cartella delle schede PDF", click: () => shell.openPath(path.join(app.getPath("documents"), "Schede Palestra")) },
        { label: "Apri cartella dati del programma", click: () => shell.openPath(DIR_DATI) },
        { type: "separator" },
        { label: "Esci", role: "quit" },
      ],
    },
    {
      label: "Modifica",
      submenu: [
        { label: "Annulla", role: "undo" },
        { label: "Ripeti", role: "redo" },
        { type: "separator" },
        { label: "Taglia", role: "cut" },
        { label: "Copia", role: "copy" },
        { label: "Incolla", role: "paste" },
        { label: "Seleziona tutto", role: "selectAll" },
      ],
    },
    {
      label: "Visualizza",
      submenu: [
        { label: "Ricarica", role: "reload" },
        { type: "separator" },
        { label: "Ingrandisci testo", role: "zoomIn" },
        { label: "Riduci testo", role: "zoomOut" },
        { label: "Dimensione normale", role: "resetZoom" },
        { type: "separator" },
        { label: "Schermo intero", role: "togglefullscreen" },
      ],
    },
    {
      label: "Aiuto",
      submenu: [
        {
          label: "Controlla aggiornamenti…",
          click: async () => dialog.showMessageBox(finestra, { type: "info", message: "Aggiornamenti", detail: await controllaAggiornamenti(true) }),
        },
        { label: "Apri file di log", click: () => shell.openPath(path.join(DIR_LOG, "server.log")) },
        { label: "Strumenti sviluppatore", role: "toggleDevTools" },
        { type: "separator" },
        {
          label: "Informazioni su Gym Schede",
          click: () =>
            dialog.showMessageBox(finestra, {
              type: "info",
              message: `Gym Schede ${app.getVersion()}`,
              detail: `Dati salvati in:\n${DIR_DATI}\n\nI backup automatici giornalieri sono nella sottocartella "backup".`,
            }),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

/* --------------------------- Backup su cloud ----------------------------- */

const FILE_CONFIG = path.join(app.getPath("userData"), "config.json");
const leggiConfig = () => {
  try {
    return JSON.parse(fs.readFileSync(FILE_CONFIG, "utf8"));
  } catch {
    return {};
  }
};
const scriviConfig = (c) => fs.writeFileSync(FILE_CONFIG, JSON.stringify(c, null, 2));

/** Cartelle di OneDrive / Google Drive / Dropbox presenti su questo PC. */
function cartelleCloud() {
  const home = app.getPath("home");
  const candidati = [
    ["OneDrive", process.env.OneDrive],
    ["OneDrive (personale)", process.env.OneDriveConsumer],
    ["OneDrive (lavoro)", process.env.OneDriveCommercial],
    ["Google Drive", "G:\\Il mio Drive"],
    ["Google Drive", "G:\\My Drive"],
    ["Google Drive", path.join(home, "Google Drive")],
    ["Dropbox", path.join(home, "Dropbox")],
  ];
  const visti = new Set();
  return candidati
    .filter(([, p]) => p && fs.existsSync(p) && !visti.has(p) && visti.add(p))
    .map(([nome, percorso]) => ({ nome, percorso }));
}

function statoBackupCloud() {
  const c = leggiConfig().backupCloud ?? {};
  return { cartella: c.cartella ?? null, ultimo: c.ultimo ?? null, esito: c.esito ?? null, ok: c.ok ?? null, suggerimenti: cartelleCloud() };
}

/** Copia coerente del database nella cartella cloud (una copia al giorno, ultime 30). */
async function eseguiBackupCloud() {
  const config = leggiConfig();
  const bc = config.backupCloud;
  if (!bc?.cartella) return statoBackupCloud();
  try {
    const dest = path.join(bc.cartella, "Gym Schede Backup");
    fs.mkdirSync(dest, { recursive: true });
    const copia = await copiaCoerente();
    const file = path.join(dest, `gym-${new Date().toISOString().slice(0, 10)}.db`);
    fs.copyFileSync(copia, `${file}.tmp`);
    fs.renameSync(`${file}.tmp`, file); // il cloud non carica mai un file a metà
    const vecchi = fs.readdirSync(dest).filter((f) => /^gym-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().reverse().slice(30);
    for (const f of vecchi) fs.rmSync(path.join(dest, f), { force: true });
    Object.assign(bc, { ultimo: new Date().toISOString(), ok: true, esito: `copiato in ${path.basename(file)}` });
  } catch (e) {
    Object.assign(bc, { ultimo: new Date().toISOString(), ok: false, esito: `non riuscito: ${e?.message ?? e}` });
    scriviLog(`backup cloud non riuscito: ${e?.stack ?? e}`);
  }
  scriviConfig(config);
  return statoBackupCloud();
}

/** Ogni ora controlla se serve il backup giornaliero su cloud. */
function pianificaBackupCloud() {
  const controlla = () => {
    const bc = leggiConfig().backupCloud;
    if (!bc?.cartella) return;
    const ultimo = bc.ultimo ? new Date(bc.ultimo).getTime() : 0;
    if (Date.now() - ultimo > 20 * 60 * 60 * 1000 || bc.ok === false) eseguiBackupCloud();
  };
  setTimeout(controlla, 60_000);
  setInterval(controlla, 60 * 60 * 1000);
}

/* ------------------------- Funzioni per la pagina ------------------------- */

function nomeFileSicuro(nome) {
  const pulito = String(nome || "scheda.pdf").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 120);
  return pulito.toLowerCase().endsWith(".pdf") ? pulito : `${pulito}.pdf`;
}

function registraIpc() {
  const daNostraPagina = (e) => (e.senderFrame?.url ?? "").startsWith(`http://127.0.0.1:${porta}/`);

  // Salva il PDF in Documenti\Schede Palestra e lo mostra nella cartella (per allegarlo su WhatsApp)
  ipcMain.handle("salva-pdf", async (e, url, nomeFile) => {
    if (!daNostraPagina(e) || typeof url !== "string" || !/^\/api\/schede\/[\w-]+\/pdf(\?download=1)?$/.test(url)) {
      throw new Error("Richiesta non valida");
    }
    const res = await fetch(`http://127.0.0.1:${porta}${url}`);
    if (!res.ok) throw new Error("Impossibile generare il PDF");
    const cartella = path.join(app.getPath("documents"), "Schede Palestra");
    fs.mkdirSync(cartella, { recursive: true });
    const base = nomeFileSicuro(nomeFile);
    let dest = path.join(cartella, base);
    for (let i = 2; fs.existsSync(dest); i++) dest = path.join(cartella, base.replace(/\.pdf$/i, ` (${i}).pdf`));
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    shell.showItemInFolder(dest);
    return { percorso: dest };
  });

  ipcMain.handle("versione", () => app.getVersion());

  ipcMain.handle("backup-cloud", async (e, azione) => {
    if (!daNostraPagina(e)) throw new Error("Richiesta non valida");
    if (azione === "stato") return statoBackupCloud();
    if (azione === "esegui") return eseguiBackupCloud();
    if (azione === "disattiva") {
      const c = leggiConfig();
      delete c.backupCloud;
      scriviConfig(c);
      return statoBackupCloud();
    }
    if (azione === "scegli") {
      const sugg = cartelleCloud()[0]?.percorso;
      const { canceled, filePaths } = await dialog.showOpenDialog(finestra, {
        title: "Scegli la cartella di OneDrive, Google Drive o Dropbox",
        defaultPath: sugg ?? app.getPath("home"),
        properties: ["openDirectory", "createDirectory"],
      });
      if (canceled || !filePaths[0]) return statoBackupCloud();
      const c = leggiConfig();
      c.backupCloud = { cartella: filePaths[0] };
      scriviConfig(c);
      return eseguiBackupCloud();
    }
    throw new Error("Azione sconosciuta");
  });
  ipcMain.handle("controlla-aggiornamenti", async () => ({ messaggio: await controllaAggiornamenti(true) }));
}

/* ------------------------- Aggiornamenti automatici ------------------------ */

let autoUpdater = null;
let aggiornamentoPronto = null;

function configuraAggiornamenti() {
  if (!app.isPackaged) return; // solo nel programma installato
  try {
    ({ autoUpdater } = require("electron-updater"));
  } catch (e) {
    scriviLog(`electron-updater non disponibile: ${e}`);
    return;
  }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = { info: (m) => scriviLog(`[aggiornamenti] ${m}`), warn: (m) => scriviLog(`[aggiornamenti] ${m}`), error: (m) => scriviLog(`[aggiornamenti] ERRORE ${m}`), debug: () => {} };

  autoUpdater.on("update-downloaded", async (info) => {
    aggiornamentoPronto = info.version;
    // Copia di sicurezza dei dati prima di aggiornare
    try {
      fs.copyFileSync(await copiaCoerente(), path.join(DIR_BACKUP, `prima-aggiornamento-${info.version}.db`));
    } catch {}
    const { response } = await dialog.showMessageBox(finestra, {
      type: "info",
      buttons: ["Riavvia e aggiorna", "Più tardi"],
      defaultId: 0,
      cancelId: 1,
      message: `È pronta la nuova versione ${info.version} di Gym Schede`,
      detail: "Il programma si chiude e si riapre in pochi secondi. I tuoi dati restano dove sono.\nSe scegli «Più tardi», l'aggiornamento verrà installato alla prossima chiusura.",
    });
    if (response === 0) installaAggiornamento();
  });

  setTimeout(() => controllaAggiornamenti(false), 15_000);
  setInterval(() => controllaAggiornamenti(false), 4 * 60 * 60 * 1000);
}

async function installaAggiornamento() {
  inUscita = true;
  await fermaServer();
  autoUpdater.quitAndInstall(true, true);
}

/** Controlla se c'è una nuova versione. In modalità manuale restituisce un messaggio per l'utente. */
async function controllaAggiornamenti(manuale) {
  if (!autoUpdater) return "Gli aggiornamenti automatici funzionano solo nel programma installato.";
  if (aggiornamentoPronto) {
    if (manuale) installaAggiornamento();
    return `La versione ${aggiornamentoPronto} è pronta: riavvio in corso…`;
  }
  try {
    const r = await autoUpdater.checkForUpdates();
    const nuova = r?.updateInfo?.version;
    if (nuova && nuova !== app.getVersion() && r?.isUpdateAvailable !== false) {
      return `È disponibile la versione ${nuova}: la sto scaricando, ti avviserò quando è pronta.`;
    }
    return `Hai già l'ultima versione (${app.getVersion()}).`;
  } catch (e) {
    scriviLog(`[aggiornamenti] controllo non riuscito: ${e?.message ?? e}`);
    return "Impossibile controllare gli aggiornamenti in questo momento (connessione assente o pagina degli aggiornamenti non raggiungibile).";
  }
}

/** All'avvio verifica che il database sia integro; se no propone di ripristinare un backup. */
async function verificaDatabase() {
  try {
    const res = await fetch(`http://127.0.0.1:${porta}/api/sistema/stato`);
    const stato = await res.json();
    scriviLog(`database: integrità ${stato.integrita}, ${stato.clienti} clienti, ${stato.schede} schede`);
    if (stato.integrita && stato.integrita !== "ok") {
      const { response } = await dialog.showMessageBox(finestra, {
        type: "warning",
        buttons: ["Ripristina un backup", "Continua"],
        defaultId: 0,
        cancelId: 1,
        message: "Il file dei dati sembra danneggiato",
        detail: "Può succedere dopo uno spegnimento improvviso del PC. Ti consiglio di ripristinare l'ultimo backup automatico (cartella «backup»).",
      });
      if (response === 0) ripristinaBackup();
    }
  } catch (e) {
    scriviLog(`verifica database non riuscita: ${e}`);
  }
}

/* --------------------------------- Avvio ---------------------------------- */

app.on("second-instance", () => {
  if (finestra) {
    if (finestra.isMinimized()) finestra.restore();
    finestra.focus();
  }
});

app.whenReady().then(async () => {
  mostraSplash();
  creaMenu();
  configuraDownload();
  try {
    backupAutomatico();
    porta = await trovaPorta();
    scriviLog(`avvio server su porta ${porta}, database ${FILE_DB}`);
    avviaServer();
    await attendiServer();
    registraIpc();
    creaFinestra();
    verificaDatabase();
    configuraAggiornamenti();
    pianificaBackupCloud();
  } catch (e) {
    scriviLog(`errore di avvio: ${e?.stack ?? e}`);
    splash?.destroy();
    dialog.showErrorBox("Gym Schede", `Impossibile avviare il programma.\n\n${e?.message ?? e}\n\nDettagli: ${path.join(DIR_LOG, "server.log")}`);
    inUscita = true;
    await fermaServer();
    app.quit();
  }
});

app.on("window-all-closed", () => app.quit());

app.on("before-quit", async (e) => {
  if (inUscita || !server) return;
  e.preventDefault();
  inUscita = true;
  await fermaServer();
  app.quit();
});
