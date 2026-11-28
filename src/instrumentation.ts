/** Eseguito da Next.js una volta all'avvio del server: prepara il database. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { prisma } = await import("./lib/prisma");
  const { inizializzaDatabase } = await import("./lib/db/inizializza");
  try {
    await inizializzaDatabase(prisma);
  } catch (e) {
    console.error("[db] inizializzazione fallita:", e);
  }
}
