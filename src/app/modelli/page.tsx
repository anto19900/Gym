"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Save, X, LayoutTemplate } from "lucide-react";
import { Bottone, Avviso, Card, Intestazione } from "@/components/ui";
import { SchedaEditor } from "@/components/SchedaEditor";
import type { VoceModello } from "@/components/Modelli";
import { api } from "@/lib/client-fetch";
import { schedaVuota, type Scheda } from "@/lib/scheda-schema";

type Aperto = { id: string | null; nome: string; descrizione: string; scheda: Scheda };

export default function ModelliPage() {
  const [lista, setLista] = useState<VoceModello[] | null>(null);
  const [aperto, setAperto] = useState<Aperto | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carica = () => api<VoceModello[]>("/api/modelli").then(setLista).catch((e) => setErrore(e.message));
  useEffect(() => {
    carica();
  }, []);

  async function apri(m: VoceModello) {
    try {
      const d = await api<{ id: string; nome: string; descrizione: string; contenuto: Scheda }>(`/api/modelli/${m.id}`);
      setAperto({ id: d.id, nome: d.nome, descrizione: d.descrizione, scheda: d.contenuto });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  function nuovo() {
    const s = schedaVuota();
    setAperto({
      id: null,
      nome: "",
      descrizione: "",
      scheda: { ...s, titoloScheda: "Nuovo modello", giorniAllenamento: [{ nomeGiorno: "Giorno A", focusMuscolare: "", esercizi: [] }] },
    });
  }

  async function salva() {
    if (!aperto) return;
    setSalvando(true);
    setErrore(null);
    try {
      const corpo = { nome: aperto.nome, descrizione: aperto.descrizione, scheda: aperto.scheda };
      if (aperto.id) await api(`/api/modelli/${aperto.id}`, { method: "PATCH", json: corpo });
      else await api("/api/modelli", { method: "POST", json: corpo });
      setOk(`Modello «${aperto.nome}» salvato.`);
      setTimeout(() => setOk(null), 3000);
      setAperto(null);
      carica();
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function elimina(m: VoceModello) {
    if (!confirm(`Eliminare il modello «${m.nome}»? Le schede già create non vengono toccate.`)) return;
    await api(`/api/modelli/${m.id}`, { method: "DELETE" }).catch((e) => setErrore(e.message));
    if (aperto?.id === m.id) setAperto(null);
    carica();
  }

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <Intestazione
        titolo="Modelli di scheda"
        sottotitolo="Schede tipo da riusare: in «Nuova Scheda» scegli «Parti da un modello» e l'AI lo adatta al cliente"
        azioni={
          <Bottone grande icona={<Plus className="h-5 w-5" />} onClick={nuovo}>
            Nuovo modello
          </Bottone>
        }
      />
      <div className="mb-4 space-y-3">
        {errore && (
          <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
            {errore}
          </Avviso>
        )}
        {ok && <Avviso tipo="successo">{ok}</Avviso>}
      </div>

      {aperto && (
        <Card className="mb-6 space-y-4 border-brand-500/40 ring-2 ring-brand-100">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{aperto.id ? "Modifica modello" : "Nuovo modello"}</h2>
            <button onClick={() => setAperto(null)} aria-label="Chiudi">
              <X className="h-5 w-5 text-slate-400" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="etichetta">Nome</span>
              <input className="campo" value={aperto.nome} onChange={(e) => setAperto({ ...aperto, nome: e.target.value })} placeholder="es. Principiante 3 giorni" />
            </label>
            <label>
              <span className="etichetta">Descrizione</span>
              <input className="campo" value={aperto.descrizione} onChange={(e) => setAperto({ ...aperto, descrizione: e.target.value })} />
            </label>
          </div>
          <SchedaEditor scheda={aperto.scheda} onChange={(s) => setAperto({ ...aperto, scheda: s })} />
          <div className="flex gap-2">
            <Bottone grande icona={<Save className="h-5 w-5" />} caricamento={salvando} disabled={aperto.nome.trim().length < 2} onClick={salva}>
              Salva modello
            </Bottone>
            <Bottone variante="secondario" onClick={() => setAperto(null)}>
              Annulla
            </Bottone>
          </div>
        </Card>
      )}

      {lista === null ? (
        <div className="py-12 text-center text-slate-400">Caricamento…</div>
      ) : lista.length === 0 ? (
        <Card className="py-12 text-center text-slate-500">
          <LayoutTemplate className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          Nessun modello ancora. Creane uno da zero, oppure dalla chat o dall&apos;archivio con «Salva come modello».
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((m) => (
            <Card key={m.id} className="flex flex-col p-5">
              <div className="flex-1">
                <h3 className="text-lg font-bold">{m.nome}</h3>
                <div className="mt-1 text-sm text-slate-500">
                  {[m.obiettivo, `${m.giorni} giorni`, `${m.esercizi} esercizi`].filter(Boolean).join(" · ")}
                </div>
                {m.descrizione && <p className="mt-2 text-sm text-slate-600">{m.descrizione}</p>}
              </div>
              <div className="mt-4 flex gap-2">
                <Bottone variante="secondario" icona={<Pencil className="h-4 w-4" />} onClick={() => apri(m)}>
                  Apri e modifica
                </Bottone>
                <Bottone variante="fantasma" className="ml-auto text-red-500" icona={<Trash2 className="h-4 w-4" />} onClick={() => elimina(m)} aria-label="Elimina modello" />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
