import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { statoDatabase } from "@/lib/db/inizializza";

export const dynamic = "force-dynamic";

/** Stato del programma: integrità del database e conteggi (usato dall'app desktop all'avvio). */
export const GET = gestisci(async () => {
  const [clienti, schede, conversazioni] = await Promise.all([prisma.cliente.count(), prisma.scheda.count(), prisma.conversazione.count()]);
  return NextResponse.json({ ...statoDatabase, clienti, schede, conversazioni });
});
