"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Save, Search, Video, X, ExternalLink } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";
import type { Imp } from "./TabImpostazioni";

type Esercizio = { id: string; nome: string; gruppo: string; attrezzo: string; esecuzione: string; videoUrl: string; attivo: boolean };
type Bozza = Omit<Esercizio, "id"> & { id?: string };

const GRUPPI = ["Petto", "Dorso", "Spalle", "Bicipiti", "Tricipiti", "Quadricipiti", "Femorali", "Glutei", "Adduttori", "Polpacci", "Addome", "Cardio", "Funzionale", "Altro"];
const VUOTA: Bozza = { nome: "", gruppo: "Petto", attrezzo: "", esecuzione: "", videoUrl: "", attivo: true };

export function TabLibreria({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const [lista, setLista] = useState<Esercizio[]>([]);
  const [q, setQ] = useState("");
  const [gruppo, setGruppo] = useState("");
  const [modifica, setModifica] = useState<Bozza | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [opzioni, setOpzioni] = useState({ soloLibreria: imp.soloLibreria, qrVideo: imp.qrVideo });

  const carica = () => api<Esercizio[]>("/api/esercizi").then(setLista).catch((e) => setErrore(e.message));
  useEffect(() => {
    carica();
  }, []);

  const filtrati = useMemo(() => {
    const t = q.trim().toLowerCase();
    return lista.filter((e) => (!gruppo || e.gruppo === gruppo) && (!t || e.nome.toLowerCase().includes(t) || e.attrezzo.toLowerCase().includes(t)));
  }, [lista, q, gruppo]);

  const gruppiPresenti = useMemo(() => [...new Set([...GRUPPI, ...lista.map((e) => e.gruppo)])], [lista]);

  async function salva() {
    if (!modifica) return;
    setSalvando(true);
    setErrore(null);
    try {
      const { id, ...dati } = modifica;
      if (id) await api(`/api/esercizi/${id}`, { method: "PATCH", json: dati });
      else await api("/api/esercizi", { method: "POST", json: dati });
      setModifica(null);
      carica();
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function aggiorna(e: Esercizio, patch: Partial<Esercizio>) {
    setLista((l) => l.map((x) => (x.id === e.id ? { ...x, ...patch } : x)));
    await api(`/api/esercizi/${e.id}`, { method: "PATCH", json: patch }).catch((err) => {
      setErrore(err.message);
      carica();
    });
  }

  async function elimina(e: Esercizio) {
    if (!confirm(`Eliminare "${e.nome}" dalla libreria?`)) return;
    await api(`/api/esercizi/${e.id}`, { method: "DELETE" }).catch((err) => setErrore(err.message));
    carica();
  }

  async function salvaOpzione(patch: Partial<typeof opzioni>) {
    setOpzioni((o) => ({ ...o, ...patch }));
    await api("/api/impostazioni", { method: "PUT", json: patch }).catch((e) => setErrore(e.message));
    onSalvato();
  }

  const conVideo = lista.filter((e) => e.videoUrl).length;

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <p className="text-sm text-slate-600">
          I nomi ufficiali degli esercizi della tua palestra ({lista.filter((e) => e.attivo).length} attivi, {conVideo} con video). L&apos;AI li usa scritti esattamente così
          e, se c&apos;è un video, nel PDF compare un <b>QR code</b> che il cliente inquadra con il telefono per vedere l&apos;esecuzione.
        </p>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-600" checked={opzioni.soloLibreria} onChange={(e) => salvaOpzione({ soloLibreria: e.target.checked })} />
          <span>
            <span className="font-semibold">Usa solo gli esercizi della libreria</span>
            <span className="block text-sm text-slate-500">Se disattivato, l&apos;AI può proporre anche altri esercizi quando servono.</span>
          </span>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-600" checked={opzioni.qrVideo} onChange={(e) => salvaOpzione({ qrVideo: e.target.checked })} />
          <span>
            <span className="font-semibold">Mostra il QR code del video nel PDF</span>
          </span>
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input className="campo pl-12" placeholder="Cerca esercizio o attrezzo…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="campo sm:w-52" value={gruppo} onChange={(e) => setGruppo(e.target.value)}>
            <option value="">Tutti i gruppi</option>
            {gruppiPresenti.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <Bottone grande icona={<Plus className="h-5 w-5" />} onClick={() => setModifica({ ...VUOTA, gruppo: gruppo || "Petto" })}>
            Nuovo
          </Bottone>
        </div>
        {errore && (
          <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
            {errore}
          </Avviso>
        )}
      </Card>

      {modifica && (
        <Card className="space-y-3 border-brand-500/40 ring-2 ring-brand-100">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">{modifica.id ? "Modifica esercizio" : "Nuovo esercizio"}</h3>
            <button onClick={() => setModifica(null)} aria-label="Annulla">
              <X className="h-5 w-5 text-slate-400" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="etichetta">Nome</span>
              <input className="campo" value={modifica.nome} onChange={(e) => setModifica({ ...modifica, nome: e.target.value })} />
            </label>
            <label>
              <span className="etichetta">Gruppo muscolare</span>
              <input className="campo" list="gruppi-muscolari" value={modifica.gruppo} onChange={(e) => setModifica({ ...modifica, gruppo: e.target.value })} />
              <datalist id="gruppi-muscolari">
                {gruppiPresenti.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </label>
          </div>
          <label className="block">
            <span className="etichetta">Attrezzo</span>
            <input className="campo" value={modifica.attrezzo} onChange={(e) => setModifica({ ...modifica, attrezzo: e.target.value })} placeholder="es. Panca piana, Manubri" />
          </label>
          <label className="block">
            <span className="etichetta">Esecuzione (breve)</span>
            <textarea className="campo" rows={2} value={modifica.esecuzione} onChange={(e) => setModifica({ ...modifica, esecuzione: e.target.value })} />
          </label>
          <label className="block">
            <span className="etichetta">Link al video (YouTube, Instagram, Google Drive…)</span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input className="campo flex-1" value={modifica.videoUrl} onChange={(e) => setModifica({ ...modifica, videoUrl: e.target.value })} placeholder="https://…" />
              {modifica.nome && (
                <a
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${modifica.nome} esecuzione`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="h-4 w-4" /> Cerca su YouTube
                </a>
              )}
            </div>
          </label>
          <Bottone grande icona={<Save className="h-5 w-5" />} caricamento={salvando} disabled={modifica.nome.trim().length < 2} onClick={salva}>
            Salva
          </Bottone>
        </Card>
      )}

      <Card className="p-2">
        {filtrati.length === 0 && <div className="py-8 text-center text-slate-500">Nessun esercizio trovato.</div>}
        <div className="divide-y divide-slate-100">
          {filtrati.map((e) => (
            <div key={e.id} className="group flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50">
              <button
                role="switch"
                aria-checked={e.attivo}
                onClick={() => aggiorna(e, { attivo: !e.attivo })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${e.attivo ? "bg-emerald-500" : "bg-slate-300"}`}
                title={e.attivo ? "Usato dall'AI" : "Non usato"}
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${e.attivo ? "left-6" : "left-1"}`} />
              </button>
              <button className="min-w-0 flex-1 text-left" onClick={() => setModifica({ ...e })}>
                <div className={`font-semibold ${e.attivo ? "text-slate-900" : "text-slate-400 line-through"}`}>{e.nome}</div>
                <div className="truncate text-xs text-slate-500">
                  {e.gruppo}
                  {e.attrezzo ? ` · ${e.attrezzo}` : ""}
                </div>
              </button>
              {e.videoUrl && (
                <a href={e.videoUrl} target="_blank" rel="noreferrer" title="Apri il video" className="rounded p-1 text-brand-600 hover:bg-brand-50">
                  <Video className="h-5 w-5" />
                </a>
              )}
              <button className="p-1 text-slate-300 opacity-0 transition hover:text-red-600 group-hover:opacity-100" onClick={() => elimina(e)} aria-label="Elimina">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
