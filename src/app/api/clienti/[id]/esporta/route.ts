import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { leggiSchedaSicura } from "@/lib/scheda-schema";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Esporta tutti i dati di un cliente (diritto di accesso e portabilità, GDPR art. 15 e 20). */
export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const c = await prisma.cliente.findUnique({ where: { id }, include: { schede: true, misure: true, abbonamenti: true } });
  if (!c) return nonTrovato("Cliente");
  const conversazioni = await prisma.conversazione.findMany({ where: { clienteId: id } });
  const dati = {
    esportatoIl: new Date().toISOString(),
    cliente: { ...c, schede: undefined, misure: undefined, abbonamenti: undefined },
    schede: c.schede.map((s) => ({ ...s, contenuto: leggiSchedaSicura(s.contenuto) ?? s.contenuto })),
    misure: c.misure,
    abbonamenti: c.abbonamenti,
    conversazioni: conversazioni.map((v) => ({ id: v.id, data: v.updatedAt, messaggi: JSON.parse(v.messaggi) })),
  };
  const nome = `Dati_${c.nome}_${c.cognome}`.normalize("NFD").replace(/[^\w]+/g, "_");
  return new Response(JSON.stringify(dati, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${nome}.json"` },
  });
});
