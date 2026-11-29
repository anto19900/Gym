/**
 * Migrazioni del database, applicate automaticamente all'avvio (vedi db/inizializza.ts).
 * Servono soprattutto per la versione desktop (.exe): il database del cliente si crea
 * e si aggiorna da solo, senza comandi Prisma.
 *
 * Per aggiungere una migrazione dopo aver modificato prisma/schema.prisma:
 *   npx prisma migrate diff --from-schema-datasource prisma/schema.prisma \
 *     --to-schema-datamodel prisma/schema.prisma --script
 * (con un database aggiornato alla migrazione precedente) e aggiungi una voce in fondo
 * all'elenco con un nome nuovo. Non modificare mai le migrazioni già pubblicate.
 */
export const MIGRAZIONI: { nome: string; sql: string }[] = [
  {
    nome: "0001_iniziale",
    sql: `
-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "cognome" TEXT NOT NULL,
    "eta" INTEGER,
    "sesso" TEXT,
    "altezza" INTEGER,
    "peso" REAL,
    "obiettivo" TEXT,
    "giorniSettimana" INTEGER,
    "problematiche" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Scheda" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clienteId" TEXT NOT NULL,
    "titolo" TEXT NOT NULL,
    "obiettivo" TEXT NOT NULL DEFAULT '',
    "durataSettimane" INTEGER NOT NULL DEFAULT 4,
    "contenuto" TEXT NOT NULL,
    "noteInterne" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Scheda_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Attrezzo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "categoria" TEXT NOT NULL DEFAULT 'Altro',
    "attivo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SchedaEsempio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "titolo" TEXT NOT NULL,
    "contenuto" TEXT NOT NULL,
    "attivo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Impostazioni" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "provider" TEXT NOT NULL DEFAULT 'anthropic',
    "apiKey" TEXT NOT NULL DEFAULT '',
    "modello" TEXT NOT NULL DEFAULT 'claude-sonnet-5-5',
    "localUrl" TEXT NOT NULL DEFAULT 'http://localhost:11434/v1',
    "localModello" TEXT NOT NULL DEFAULT '',
    "localApiKey" TEXT NOT NULL DEFAULT '',
    "filosofia" TEXT NOT NULL DEFAULT '',
    "regoleProblematiche" TEXT NOT NULL DEFAULT '',
    "tonoVoce" TEXT NOT NULL DEFAULT '',
    "nomePalestra" TEXT NOT NULL DEFAULT 'La Mia Palestra',
    "sottotitolo" TEXT NOT NULL DEFAULT '',
    "colorePrimario" TEXT NOT NULL DEFAULT '#E11D48',
    "coloreSecondario" TEXT NOT NULL DEFAULT '#111827',
    "piePagina" TEXT NOT NULL DEFAULT '',
    "noteRiscaldamento" TEXT NOT NULL DEFAULT '',
    "logo" TEXT NOT NULL DEFAULT '',
    "eserciziPerPagina" INTEGER NOT NULL DEFAULT 10,
    "mostraDatiFisici" BOOLEAN NOT NULL DEFAULT true
);

-- CreateIndex
CREATE INDEX "Cliente_cognome_nome_idx" ON "Cliente"("cognome", "nome");

-- CreateIndex
CREATE INDEX "Scheda_clienteId_createdAt_idx" ON "Scheda"("clienteId", "createdAt");
`,
  },
  {
    nome: "0002_conversazioni",
    sql: `
CREATE TABLE "Conversazione" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "titolo" TEXT NOT NULL DEFAULT '',
    "clienteId" TEXT,
    "schedaBaseId" TEXT,
    "messaggi" TEXT NOT NULL DEFAULT '[]',
    "datiRaccolti" TEXT NOT NULL DEFAULT '{}',
    "mancanti" TEXT NOT NULL DEFAULT '[]',
    "bozza" TEXT,
    "schedaSalvataId" TEXT,
    "inCorso" BOOLEAN NOT NULL DEFAULT false,
    "errore" TEXT,
    "chiusa" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "Conversazione_updatedAt_idx" ON "Conversazione"("updatedAt");
`,
  },
  {
    // Libreria esercizi + impostazioni per invio schede, colonne carichi e QR video.
    // ADD COLUMN invece di ricreare la tabella: i dati esistenti non vengono toccati.
    nome: "0003_libreria_invio_carichi",
    sql: `
CREATE TABLE "Esercizio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "gruppo" TEXT NOT NULL DEFAULT 'Altro',
    "attrezzo" TEXT NOT NULL DEFAULT '',
    "esecuzione" TEXT NOT NULL DEFAULT '',
    "videoUrl" TEXT NOT NULL DEFAULT '',
    "attivo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "Esercizio_nome_key" ON "Esercizio"("nome");

CREATE INDEX "Esercizio_gruppo_idx" ON "Esercizio"("gruppo");

ALTER TABLE "Impostazioni" ADD COLUMN "colonneCarichi" INTEGER NOT NULL DEFAULT -1;
ALTER TABLE "Impostazioni" ADD COLUMN "qrVideo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Impostazioni" ADD COLUMN "soloLibreria" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Impostazioni" ADD COLUMN "testoMessaggio" TEXT NOT NULL DEFAULT 'Ciao {nome}! 💪 Ecco la tua nuova scheda di allenamento «{titolo}». Per qualsiasi dubbio chiedi pure in sala. Buon allenamento!';
ALTER TABLE "Impostazioni" ADD COLUMN "oggettoEmail" TEXT NOT NULL DEFAULT 'La tua scheda di allenamento – {palestra}';
ALTER TABLE "Impostazioni" ADD COLUMN "smtpHost" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Impostazioni" ADD COLUMN "smtpPorta" INTEGER NOT NULL DEFAULT 587;
ALTER TABLE "Impostazioni" ADD COLUMN "smtpSicuro" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Impostazioni" ADD COLUMN "smtpUtente" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Impostazioni" ADD COLUMN "smtpPassword" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Impostazioni" ADD COLUMN "smtpMittente" TEXT NOT NULL DEFAULT '';
`,
  },
];
