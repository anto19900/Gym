import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { ClienteInput } from "@/lib/validazione";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const cliente = await prisma.cliente.findUnique({
    where: { id },
    include: { schede: { orderBy: { createdAt: "desc" } } },
  });
  if (!cliente) return nonTrovato("Cliente");
  return NextResponse.json({
    ...cliente,
    schede: cliente.schede.map((s) => ({ ...s, contenuto: JSON.parse(s.contenuto) })),
  });
});

export const PUT = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const dati = ClienteInput.partial().parse(await req.json());
  const cliente = await prisma.cliente.update({ where: { id }, data: dati });
  return NextResponse.json(cliente);
});

export const DELETE = gestisci(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  await prisma.cliente.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
