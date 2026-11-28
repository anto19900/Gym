import { prisma } from "@/lib/prisma";
import { gestisci, nonTrovato } from "@/lib/api";
import { SchedaSchema } from "@/lib/scheda-schema";
import { generaPdf, nomeFilePdf, rispostaPdf } from "@/lib/pdf/render";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

export const GET = gestisci(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const s = await prisma.scheda.findUnique({ where: { id } });
  if (!s) return nonTrovato("Scheda");
  const scheda = SchedaSchema.parse(JSON.parse(s.contenuto));
  const download = new URL(req.url).searchParams.get("download") === "1";
  const pdf = await generaPdf(scheda, s.createdAt);
  return rispostaPdf(pdf, nomeFilePdf(scheda), download);
});
