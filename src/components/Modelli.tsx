"use client";

import { useEffect, useState } from "react";
import { X, LayoutTemplate, Sparkles, Copy, Save } from "lucide-react";
import { Bottone, Avviso } from "@/components/ui";
import { api } from "@/lib/client-fetch";
import type { Scheda } from "@/lib/scheda-schema";

export type VoceModello = { id: string; nome: string; descrizione: string; giorni: number; esercizi: number; obiettivo: string; durataSettimane: number };

/** Finestra per scegliere un modello: adattarlo con l'AI o usarlo così com'è. */
export function SceltaModello({
  onChiudi,
  onAdatta,
  onUsa,
  puoAdattare,
}: {
  onChiudi: () => void;
  onAdatta: (m: VoceModello) => void;
  onUsa: (m: VoceModello) => void;
  puoAdattare: boolean;
}) {
  const [lista, setLista] = useState<VoceModello[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  useEffect(() => {
    api<VoceModello[]>("/api/modelli").then(setLista).catch((e) => setErrore(e.message));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onChiudi}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <LayoutTemplate className="h-5 w-5 text-brand-600" /> Parti da un modello
          </h2>
          <button onClick={onChiudi} className="rounded-lg p-1 hover:bg-slate-100" aria-label="Chiudi">
            <X className="h-5 w-5" />
          </button>
        </div>
        {!puoAdattare && (
          <p className="mb-3 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">
            Per far adattare il modello dall&apos;AI servono prima nome, età, obiettivo e giorni del cliente. Puoi comunque usarlo così com&apos;è.
          </p>
        )}
        {errore && <Avviso tipo="errore">{errore}</Avviso>}
        {lista?.length === 0 && (
          <p className="py-6 text-center text-slate-500">
            Non hai ancora modelli. Crea una scheda e premi «Salva come modello», oppure salvane una dall&apos;archivio clienti.
          </p>
        )}
        <div className="space-y-3">
          {lista?.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 p-4">
              <div className="font-bold">{m.nome}</div>
              <div className="text-sm text-slate-500">
                {[m.obiettivo, `${m.giorni} giorni`, `${m.esercizi} esercizi`, m.durataSettimane && `${m.durataSettimane} settimane`].filter(Boolean).join(" · ")}
              </div>
              {m.descrizione && <div className="mt-1 text-sm text-slate-600">{m.descrizione}</div>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Bottone icona={<Sparkles className="h-4 w-4" />} disabled={!puoAdattare} onClick={() => onAdatta(m)}>
                  Adatta al cliente con l&apos;AI
                </Bottone>
                <Bottone variante="secondario" icona={<Copy className="h-4 w-4" />} onClick={() => onUsa(m)}>
                  Usa così com&apos;è
                </Bottone>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Finestra "Salva come modello". */
export function SalvaModello({ scheda, onChiudi }: { scheda: Scheda; onChiudi: (salvato?: string) => void }) {
  const [nome, setNome] = useState(scheda.titoloScheda.replace(/\s*[-–]\s*(fase|mesociclo).*$/i, ""));
  const [descrizione, setDescrizione] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salva() {
    setSalvando(true);
    setErrore(null);
    try {
      await api("/api/modelli", { method: "POST", json: { nome, descrizione, scheda } });
      onChiudi(nome);
    } catch (e) {
      setErrore((e as Error).message);
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => onChiudi()}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-1 text-xl font-bold">Salva come modello</h2>
        <p className="mb-4 text-sm text-slate-500">I dati personali del cliente non vengono salvati nel modello: restano solo esercizi, giornate, obiettivo e note.</p>
        <label className="mb-3 block">
          <span className="etichetta">Nome del modello</span>
          <input className="campo" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="es. Principiante 3 giorni" autoFocus />
        </label>
        <label className="block">
          <span className="etichetta">Descrizione (facoltativa)</span>
          <input className="campo" value={descrizione} onChange={(e) => setDescrizione(e.target.value)} placeholder="es. per chi inizia, macchinari e manubri" />
        </label>
        {errore && (
          <div className="mt-3">
            <Avviso tipo="errore">{errore}</Avviso>
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Bottone variante="secondario" onClick={() => onChiudi()}>
            Annulla
          </Bottone>
          <Bottone grande icona={<Save className="h-5 w-5" />} caricamento={salvando} disabled={nome.trim().length < 2} onClick={salva}>
            Salva modello
          </Bottone>
        </div>
      </div>
    </div>
  );
}
