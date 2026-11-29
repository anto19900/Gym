import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { fineScheda, giorniDa, GIORNO_MS } from "@/lib/date";

export const dynamic = "force-dynamic";

/** Tutto ciò che serve alla pagina iniziale, in poche query. */
export const GET = gestisci(async () => {
  const oggi = new Date();
  const [clienti, bozze, schedeMese] = await Promise.all([
    prisma.cliente.findMany({
      select: {
        id: true,
        nome: true,
        cognome: true,
        telefono: true,
        consensoPrivacy: true,
        createdAt: true,
        schede: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, titolo: true, createdAt: true, durataSettimane: true } },
        abbonamenti: { orderBy: { scadenza: "desc" }, take: 1, select: { id: true, tipo: true, scadenza: true, pagato: true, importo: true } },
      },
    }),
    prisma.conversazione.findMany({
      where: { bozza: { not: null }, schedaSalvataId: null, updatedAt: { gte: new Date(oggi.getTime() - 30 * GIORNO_MS) } },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, titolo: true, updatedAt: true },
    }),
    prisma.scheda.count({ where: { createdAt: { gte: new Date(oggi.getFullYear(), oggi.getMonth(), 1) } } }),
  ]);

  const schedeInScadenza = [];
  const senzaScheda = [];
  const abbonamentiScaduti = [];
  const abbonamentiInScadenza = [];
  const nonPagati = [];
  let abbonamentiAttivi = 0;

  for (const c of clienti) {
    const base = { clienteId: c.id, nome: c.nome, cognome: c.cognome, telefono: c.telefono };
    const s = c.schede[0];
    if (!s) senzaScheda.push({ ...base, dal: c.createdAt });
    else {
      const fine = fineScheda(s.createdAt, s.durataSettimane);
      const giorni = giorniDa(fine, oggi);
      if (giorni <= 7 && giorni >= -30) schedeInScadenza.push({ ...base, schedaId: s.id, titolo: s.titolo, fine, giorni });
    }
    const a = c.abbonamenti[0];
    if (a) {
      const giorni = giorniDa(a.scadenza, oggi);
      const voce = { ...base, abbonamentoId: a.id, tipo: a.tipo, scadenza: a.scadenza, giorni, pagato: a.pagato, importo: a.importo };
      if (giorni >= 0) abbonamentiAttivi++;
      if (giorni < 0 && giorni >= -60) abbonamentiScaduti.push(voce);
      else if (giorni >= 0 && giorni <= 7) abbonamentiInScadenza.push(voce);
      if (!a.pagato && giorni >= -60) nonPagati.push(voce);
    }
  }
  const perGiorni = (x: { giorni: number }, y: { giorni: number }) => x.giorni - y.giorni;

  return NextResponse.json({
    totali: {
      clienti: clienti.length,
      schedeMese,
      abbonamentiAttivi,
      senzaConsenso: clienti.filter((c) => !c.consensoPrivacy).length,
    },
    schedeInScadenza: schedeInScadenza.sort(perGiorni),
    senzaScheda: senzaScheda.sort((x, y) => +y.dal - +x.dal).slice(0, 12),
    bozze,
    abbonamentiScaduti: abbonamentiScaduti.sort(perGiorni),
    abbonamentiInScadenza: abbonamentiInScadenza.sort(perGiorni),
    nonPagati: nonPagati.sort(perGiorni),
  });
});
