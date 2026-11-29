/**
 * Imposta la versione del programma a partire dal tag della release
 * (v1 → 1.0.0, V1.2 → 1.2.0, v2.0.3 → 2.0.3). Gli aggiornamenti automatici
 * confrontano questo numero: ogni nuova release deve avere un tag più alto.
 * Uso: node scripts/versione-da-tag.mjs <tag>
 */
import fs from "node:fs";

const tag = (process.argv[2] ?? "").trim();
const m = /^[vV]?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(tag);
if (!m) {
  console.log(`Tag "${tag}" non numerico: versione lasciata invariata.`);
  process.exit(0);
}
const versione = `${Number(m[1])}.${Number(m[2] ?? 0)}.${Number(m[3] ?? 0)}`;
for (const file of ["package.json", "desktop/package.json"]) {
  const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  pkg.version = versione;
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
}
console.log(`Versione impostata a ${versione} (dal tag ${tag})`);
