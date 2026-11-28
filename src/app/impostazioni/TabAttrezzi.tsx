"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";

type Attrezzo = { id: string; nome: string; categoria: string; attivo: boolean };

const CATEGORIE = ["Pesi liberi", "Panche e rack", "Macchinari", "Cavi", "Cardio", "Accessori", "Altro"];

export function TabAttrezzi() {
  const [lista, setLista] = useState<Attrezzo[]>([]);
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState("Macchinari");
  const [errore, setErrore] = useState<string | null>(null);

  const carica = () => api<Attrezzo[]>("/api/attrezzi").then(setLista).catch((e) => setErrore(e.message));
  useEffect(() => {
    carica();
  }, []);

  const gruppi = useMemo(() => {
    const m = new Map<string, Attrezzo[]>();
    for (const a of lista) m.set(a.categoria, [...(m.get(a.categoria) ?? []), a]);
    return [...m.entries()].sort(([a], [b]) => CATEGORIE.indexOf(a) - CATEGORIE.indexOf(b));
  }, [lista]);

  async function aggiungi() {
    if (!nome.trim()) return;
    try {
      await api("/api/attrezzi", { method: "POST", json: { nome, categoria } });
      setNome("");
      carica();
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function aggiorna(a: Attrezzo, patch: Partial<Attrezzo>) {
    setLista((l) => l.map((x) => (x.id === a.id ? { ...x, ...patch } : x)));
    try {
      await api(`/api/attrezzi/${a.id}`, { method: "PATCH", json: patch });
    } catch (e) {
      setErrore((e as Error).message);
      carica();
    }
  }

  async function elimina(a: Attrezzo) {
    if (!confirm(`Eliminare "${a.nome}"?`)) return;
    try {
      await api(`/api/attrezzi/${a.id}`, { method: "DELETE" });
      carica();
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  const attivi = lista.filter((a) => a.attivo).length;

  return (
    <div className="space-y-6">
      <Card>
        <p className="mb-4 text-sm text-slate-600">
          L&apos;AI userà <b>solo</b> gli attrezzi attivi ({attivi} su {lista.length}). Spegni l&apos;interruttore se un macchinario è guasto o in manutenzione.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="campo flex-1" placeholder="Nome attrezzo (es. Pressa orizzontale)" value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === "Enter" && aggiungi()} />
          <select className="campo sm:w-48" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIE.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <Bottone grande icona={<Plus className="h-5 w-5" />} onClick={aggiungi} disabled={!nome.trim()}>
            Aggiungi
          </Bottone>
        </div>
        {errore && (
          <div className="mt-3">
            <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
              {errore}
            </Avviso>
          </div>
        )}
      </Card>

      {gruppi.map(([cat, attrezzi]) => (
        <Card key={cat} className="p-4">
          <h3 className="mb-2 px-2 font-bold text-slate-700">{cat}</h3>
          <div className="grid gap-1 sm:grid-cols-2">
            {attrezzi.map((a) => (
              <div key={a.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
                <button
                  role="switch"
                  aria-checked={a.attivo}
                  onClick={() => aggiorna(a, { attivo: !a.attivo })}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition ${a.attivo ? "bg-emerald-500" : "bg-slate-300"}`}
                  title={a.attivo ? "Disponibile" : "Non disponibile"}
                >
                  <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${a.attivo ? "left-6" : "left-1"}`} />
                </button>
                <span className={`flex-1 ${a.attivo ? "text-slate-900" : "text-slate-400 line-through"}`}>{a.nome}</span>
                <button className="p-1 text-slate-300 opacity-0 transition hover:text-red-600 group-hover:opacity-100" onClick={() => elimina(a)} aria-label="Elimina">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
