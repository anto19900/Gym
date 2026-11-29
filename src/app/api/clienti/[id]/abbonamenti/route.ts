import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { AbbonamentoInput } from "@/lib/validazione";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  return NextResponse.json(await prisma.abbonamento.findMany({ where: { clienteId: id }, orderBy: { scadenza: "desc" } }));
});

export const POST = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const d = AbbonamentoInput.parse(await req.json());
  const cliente = await prisma.cliente.findUnique({ where: { id }, select: { id: true } });
  if (!cliente) return nonTrovato("Cliente");
  return NextResponse.json(await prisma.abbonamento.create({ data: { ...d, clienteId: id } }), { status: 201 });
});
