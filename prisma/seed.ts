/**
 * Inizializza il database di sviluppo: applica le migrazioni e inserisce i dati iniziali.
 * Eseguito con `npm run setup` (o `npx prisma db seed`). Idempotente.
 */
import { inizializzaDatabase } from "../src/lib/db/inizializza";
import { creaPrismaClient } from "../src/lib/db/client";

try {
  process.loadEnvFile();
} catch {}

const prisma = creaPrismaClient();

inizializzaDatabase(prisma)
  .then(() => console.log("✅ Database pronto."))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
