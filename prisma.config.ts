import { defineConfig } from "prisma/config";

// Prisma 7 non legge più .env da solo: lo carichiamo con la funzione nativa di Node.
try {
  process.loadEnvFile();
} catch {
  // .env assente: si usano le variabili d'ambiente o il valore predefinito
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { seed: "tsx prisma/seed.ts" },
  datasource: { url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" },
});
