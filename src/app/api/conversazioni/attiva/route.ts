import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { gestisci } from "@/lib/api";
import { inStato } from "@/lib/conversazioni";

export const dynamic = "force-dynamic";

/** L'ultima conversazione non chiusa: è quella che si riapre tornando su "Nuova Scheda". */
export const GET = gestisci(async () => {
  const c = await prisma.conversazione.findFirst({ where: { chiusa: false }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json(c ? inStato(c) : null);
});
