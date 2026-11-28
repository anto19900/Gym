import { z } from "zod";
import { gestisci } from "@/lib/api";
import { SchedaSchema } from "@/lib/scheda-schema";
import { generaPdf, nomeFilePdf, rispostaPdf } from "@/lib/pdf/render";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Genera il PDF di una scheda non ancora salvata (anteprima). */
export const POST = gestisci(async (req: Request) => {
  const { scheda } = z.object({ scheda: SchedaSchema }).parse(await req.json());
  return rispostaPdf(await generaPdf(scheda), nomeFilePdf(scheda), false);
});
