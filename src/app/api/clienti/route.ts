import { NextResponse } from "next/server";
import { ClienteInput } from "@/lib/validazione";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";

export const dynamic = "force-dynamic";



export const GET = gestisci(async (req: Request) => {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const parole = q.split(/\s+/).filter(Boolean);
  const clienti = await prisma.cliente.findMany({
    where: parole.length
      ? { AND: parole.map((p) => ({ OR: [{ nome: { contains: p } }, { cognome: { contains: p } }] })) }
      : undefined,
    orderBy: [{ cognome: "asc" }, { nome: "asc" }],
    include: {
      _count: { select: { schede: true } },
      schede: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true, titolo: true } },
      abbonamenti: { orderBy: { scadenza: "desc" }, take: 1, select: { scadenza: true, pagato: true } },
    },
  });
  return NextResponse.json(clienti);
});

export const POST = gestisci(async (req: Request) => {
  const dati = ClienteInput.parse(await req.json());
  const cliente = await prisma.cliente.create({ data: { ...dati, ...(dati.consensoPrivacy ? { consensoData: new Date() } : {}) } });
  return NextResponse.json(cliente, { status: 201 });
});
