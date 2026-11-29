import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { MisuraInput } from "@/lib/validazione";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  return NextResponse.json(await prisma.misura.findMany({ where: { clienteId: id }, orderBy: { data: "asc" } }));
});

export const POST = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const d = MisuraInput.parse(await req.json());
  if (![d.peso, d.grasso, d.vita, d.fianchi, d.petto, d.braccio, d.coscia].some((v) => v != null)) {
    return NextResponse.json({ errore: "Inserisci almeno una misura." }, { status: 400 });
  }
  const cliente = await prisma.cliente.findUnique({ where: { id }, select: { id: true } });
  if (!cliente) return nonTrovato("Cliente");
  const misura = await prisma.$transaction(async (tx) => {
    const m = await tx.misura.create({ data: { ...d, clienteId: id } });
    // Il peso più recente aggiorna anche la scheda anagrafica
    if (d.peso != null) {
      const ultima = await tx.misura.findFirst({ where: { clienteId: id, peso: { not: null } }, orderBy: { data: "desc" } });
      if (ultima?.id === m.id) await tx.cliente.update({ where: { id }, data: { peso: d.peso } });
    }
    return m;
  });
  return NextResponse.json(misura, { status: 201 });
});
