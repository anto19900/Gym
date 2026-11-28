/**
 * Prepara il server Next.js "standalone" da includere nell'app desktop:
 *  1. build Next.js in modalità standalone;
 *  2. copia file statici, motori Prisma (Windows inclusi) e icona;
 *  3. rimuove file che non devono finire nell'installer (.env, database di sviluppo).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const standalone = path.join(root, ".next", "standalone");
const esegui = (cmd, env = {}) => execSync(cmd, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });

console.log("▶ Build Next.js (standalone)…");
fs.rmSync(standalone, { recursive: true, force: true });
esegui("npx prisma generate");
esegui("npx next build", { DESKTOP_BUILD: "1", NEXT_TELEMETRY_DISABLED: "1" });

console.log("▶ Copia file statici…");
fs.cpSync(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"), { recursive: true });
if (fs.existsSync(path.join(root, "public"))) fs.cpSync(path.join(root, "public"), path.join(standalone, "public"), { recursive: true });

console.log("▶ Copia motori Prisma…");
const srcPrisma = path.join(root, "node_modules", ".prisma", "client");
const dstPrisma = path.join(standalone, "node_modules", ".prisma", "client");
fs.mkdirSync(dstPrisma, { recursive: true });
fs.cpSync(srcPrisma, dstPrisma, { recursive: true });
const motori = fs.readdirSync(dstPrisma).filter((f) => f.includes("query_engine"));
if (!motori.some((f) => f.includes("windows"))) throw new Error("Motore Prisma per Windows mancante: controlla binaryTargets in prisma/schema.prisma");
console.log("  motori:", motori.join(", "));

console.log("▶ Copia completa dei pacchetti PDF (font standard inclusi)…");
// Il tracciamento di Next.js non vede i file caricati dinamicamente (es. font di pdfkit)
const daCopiare = ["pdfkit", "fontkit", "@react-pdf"];
for (const pkg of daCopiare) {
  const src = path.join(root, "node_modules", pkg);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(standalone, "node_modules", pkg), { recursive: true });
}

console.log("▶ Pulizia…");
// sharp (ottimizzazione immagini) non è usato e i suoi binari sono specifici del sistema di build
for (const d of ["@img", "sharp"]) fs.rmSync(path.join(standalone, "node_modules", d), { recursive: true, force: true });
for (const f of fs.readdirSync(standalone)) {
  if (f.startsWith(".env")) fs.rmSync(path.join(standalone, f), { force: true });
}
fs.rmSync(path.join(standalone, "prisma"), { recursive: true, force: true });
fs.rmSync(path.join(standalone, "desktop"), { recursive: true, force: true });
fs.rmSync(path.join(standalone, "dist-desktop"), { recursive: true, force: true });

console.log("▶ Icona e versione…");
fs.copyFileSync(path.join(root, "build", "icon.png"), path.join(root, "desktop", "icon.png"));
const versione = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
const pkgDesktop = path.join(root, "desktop", "package.json");
const pd = JSON.parse(fs.readFileSync(pkgDesktop, "utf8"));
pd.version = versione;
fs.writeFileSync(pkgDesktop, JSON.stringify(pd, null, 2) + "\n");

console.log(`✅ Server desktop pronto in .next/standalone (versione ${versione})`);
