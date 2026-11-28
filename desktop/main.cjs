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
const { app, BrowserWindow, Menu, dialog, shell, session } = require("electron");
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
    webPreferences: { contextIsolation: true, sandbox: true, plugins: true /* visualizzatore PDF */ },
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

  finestra.loadURL(`${base}/nuova-scheda`);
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
  fs.copyFileSync(FILE_DB, filePath);
  dialog.showMessageBox(finestra, { type: "info", message: "Backup salvato", detail: filePath });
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
    creaFinestra();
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
