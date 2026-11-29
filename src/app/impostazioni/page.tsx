"use client";

import { useEffect, useState } from "react";
import { KeyRound, Dumbbell, Brain, BookOpen, Palette, ListChecks, Send } from "lucide-react";
import { Intestazione, Avviso } from "@/components/ui";
import { api } from "@/lib/client-fetch";
import { TabApi, TabMetodologia, TabLayout, TabInvio, type Imp } from "./TabImpostazioni";
import { TabLibreria } from "./TabLibreria";
import { TabAttrezzi } from "./TabAttrezzi";
import { TabEsempi } from "./TabEsempi";

const TAB = [
  { id: "api", etichetta: "Collegamento AI", icona: KeyRound },
  { id: "attrezzi", etichetta: "Attrezzatura", icona: Dumbbell },
  { id: "libreria", etichetta: "Libreria esercizi", icona: ListChecks },
  { id: "metodo", etichetta: "Metodologia", icona: Brain },
  { id: "esempi", etichetta: "Schede Esempio", icona: BookOpen },
  { id: "layout", etichetta: "Layout PDF", icona: Palette },
  { id: "invio", etichetta: "Invio schede", icona: Send },
] as const;

type TabId = (typeof TAB)[number]["id"];

export default function ImpostazioniPage() {
  const [tab, setTab] = useState<TabId>("api");

  // Apertura diretta di una scheda: /impostazioni?tab=invio
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TAB.some((x) => x.id === t)) setTab(t as TabId);
  }, []);
  const [imp, setImp] = useState<Imp | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const ricarica = () =>
    api<Imp>("/api/impostazioni")
      .then(setImp)
      .catch((e) => setErrore(e.message));

  useEffect(() => {
    ricarica();
  }, []);

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <Intestazione titolo="Impostazioni" sottotitolo="Insegna all'AI come lavori: attrezzi, metodo, esempi e aspetto del PDF" />

      <div className="mb-6 flex flex-wrap gap-2">
        {TAB.map(({ id, etichetta, icona: Icona }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 font-semibold transition ${
              tab === id ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icona className="h-5 w-5" />
            {etichetta}
          </button>
        ))}
      </div>

      {errore && <Avviso tipo="errore">{errore}</Avviso>}

      {tab === "attrezzi" && <TabAttrezzi />}
      {tab === "esempi" && <TabEsempi />}
      {imp && tab === "api" && <TabApi imp={imp} onSalvato={ricarica} />}
      {imp && tab === "metodo" && <TabMetodologia imp={imp} onSalvato={ricarica} />}
      {imp && tab === "layout" && <TabLayout imp={imp} onSalvato={ricarica} />}
      {imp && tab === "libreria" && <TabLibreria imp={imp} onSalvato={ricarica} />}
      {imp && tab === "invio" && <TabInvio imp={imp} onSalvato={ricarica} />}
    </div>
  );
}
