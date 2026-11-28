"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Upload, Save, ChevronDown, ChevronUp, X } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";

type Esempio = { id: string; titolo: string; contenuto: string; attivo: boolean; createdAt: string };

export function TabEsempi() {
  const [lista, setLista] = useState<Esempio[]>([]);
  const [nuovo, setNuovo] = useState<{ titolo: string; contenuto: string } | null>(null);
  const [estraendo, setEstraendo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [aperto, setAperto] = useState<string | null>(null);

  const carica = () => api<Esempio[]>("/api/esempi").then(setLista).catch((e) => setErrore(e.message));
  useEffect(() => {
    carica();
  }, []);

  async function daFile(file: File | undefined) {
    if (!file) return;
    setEstraendo(true);
    setErrore(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await api<{ testo: string; titolo: string }>("/api/esempi/estrai", { method: "POST", body: fd });
      setNuovo({ titolo: r.titolo, contenuto: r.testo });
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setEstraendo(false);
    }
  }

  async function salvaNuovo() {
    if (!nuovo) return;
    setSalvando(true);
    setErrore(null);
    try {
      await api("/api/esempi", { method: "POST", json: nuovo });
      setNuovo(null);
      carica();
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function aggiorna(e: Esempio, patch: Partial<Esempio>) {
    try {
      await api(`/api/esempi/${e.id}`, { method: "PATCH", json: patch });
      carica();
    } catch (err) {
      setErrore((err as Error).message);
    }
  }

  async function elimina(e: Esempio) {
    if (!confirm(`Eliminare l'esempio «${e.titolo}»?`)) return;
    await api(`/api/esempi/${e.id}`, { method: "DELETE" }).catch((err) => setErrore(err.message));
    carica();
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg font-bold">Le tue schede storiche</h2>
        <p className="mt-1 text-sm text-slate-500">
          Carica 3-5 schede vere che hai fatto in passato. L&apos;AI le studia per copiare il tuo stile: come dividi le giornate, come chiami gli esercizi, come scrivi serie e recuperi.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700 ${estraendo ? "pointer-events-none opacity-60" : ""}`}>
            <Upload className="h-5 w-5" />
            {estraendo ? "Lettura del file in corso…" : "Carica PDF o foto della scheda"}
            <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => daFile(e.target.files?.[0])} />
          </label>
          <Bottone grande variante="secondario" icona={<Plus className="h-5 w-5" />} onClick={() => setNuovo({ titolo: "", contenuto: "" })}>
            Incolla il testo
          </Bottone>
        </div>
        {errore && (
          <div className="mt-4">
            <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
              {errore}
            </Avviso>
          </div>
        )}
      </Card>

      {nuovo && (
        <Card className="border-brand-500/40 ring-2 ring-brand-100">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">Nuova scheda esempio — controlla il testo e salva</h3>
            <button onClick={() => setNuovo(null)} aria-label="Annulla">
              <X className="h-5 w-5 text-slate-400" />
            </button>
          </div>
          <input className="campo mb-3" placeholder="Titolo (es. Ipertrofia 4 giorni avanzato)" value={nuovo.titolo} onChange={(e) => setNuovo({ ...nuovo, titolo: e.target.value })} />
          <textarea
            className="campo font-mono text-sm"
            rows={16}
            placeholder={"GIORNO A - PETTO / TRICIPITI\nPanca piana | 4 | 10-8-6-6 | 2' | ...\n..."}
            value={nuovo.contenuto}
            onChange={(e) => setNuovo({ ...nuovo, contenuto: e.target.value })}
          />
          <Bottone grande className="mt-3" icona={<Save className="h-5 w-5" />} caricamento={salvando} onClick={salvaNuovo}>
            Salva nell&apos;archivio esempi
          </Bottone>
        </Card>
      )}

      {lista.map((e) => (
        <EsempioCard key={e.id} e={e} aperto={aperto === e.id} onToggle={() => setAperto(aperto === e.id ? null : e.id)} onAggiorna={(p) => aggiorna(e, p)} onElimina={() => elimina(e)} />
      ))}
      {lista.length === 0 && !nuovo && <Card className="py-10 text-center text-slate-500">Nessuna scheda esempio caricata.</Card>}
    </div>
  );
}

function EsempioCard({
  e,
  aperto,
  onToggle,
  onAggiorna,
  onElimina,
}: {
  e: Esempio;
  aperto: boolean;
  onToggle: () => void;
  onAggiorna: (p: Partial<Esempio>) => void;
  onElimina: () => void;
}) {
  const [testo, setTesto] = useState(e.contenuto);
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <button
          role="switch"
          aria-checked={e.attivo}
          onClick={() => onAggiorna({ attivo: !e.attivo })}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${e.attivo ? "bg-emerald-500" : "bg-slate-300"}`}
          title={e.attivo ? "Usata dall'AI" : "Non usata"}
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${e.attivo ? "left-6" : "left-1"}`} />
        </button>
        <button className="flex flex-1 items-center gap-2 text-left" onClick={onToggle}>
          <span className="font-bold">{e.titolo}</span>
          <span className="text-sm text-slate-400">{e.contenuto.split("\n").length} righe</span>
          {aperto ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <button className="p-1 text-slate-400 hover:text-red-600" onClick={onElimina} aria-label="Elimina">
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
      {aperto && (
        <div className="mt-3">
          <textarea className="campo font-mono text-sm" rows={16} value={testo} onChange={(ev) => setTesto(ev.target.value)} />
          <Bottone className="mt-2" icona={<Save className="h-4 w-4" />} disabled={testo === e.contenuto} onClick={() => onAggiorna({ contenuto: testo })}>
            Salva modifiche
          </Bottone>
        </div>
      )}
    </Card>
  );
}
