"use client";

import { useState } from "react";
import { CreditCard, Plus, Trash2, MessageCircle, Check, RefreshCw } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";

export type Abbonamento = { id: string; tipo: string; inizio: string; scadenza: string; importo: number | null; pagato: boolean; note: string };

const TIPI = [
  { tipo: "Mensile", mesi: 1 },
  { tipo: "Trimestrale", mesi: 3 },
  { tipo: "Semestrale", mesi: 6 },
  { tipo: "Annuale", mesi: 12 },
  { tipo: "10 ingressi", mesi: 3 },
];

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
function piuMesi(isoData: string, mesi: number) {
  const d = new Date(`${isoData}T12:00:00`);
  d.setMonth(d.getMonth() + mesi);
  d.setDate(d.getDate() - 1);
  return iso(d);
}

function stato(a: Abbonamento) {
  const giorni = Math.round((new Date(a.scadenza).setHours(12) - new Date().setHours(12)) / 86400000);
  if (giorni < 0) return { testo: `Scaduto da ${-giorni} gg`, classe: "bg-red-50 text-red-700" };
  if (giorni <= 7) return { testo: giorni === 0 ? "Scade oggi" : `Scade tra ${giorni} gg`, classe: "bg-amber-50 text-amber-800" };
  return { testo: "Attivo", classe: "bg-emerald-50 text-emerald-700" };
}

export function Abbonamenti({ clienteId, abbonamenti, onCambio }: { clienteId: string; abbonamenti: Abbonamento[]; onCambio: () => void }) {
  const corrente = abbonamenti[0];
  const [form, setForm] = useState<{ tipo: string; inizio: string; scadenza: string; importo: string; pagato: boolean } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  function nuovo(rinnovo = false) {
    // Il rinnovo parte dal giorno dopo la scadenza attuale (se non è già passata da molto)
    const scaduto = corrente && new Date(corrente.scadenza) < new Date();
    const inizioVero = rinnovo && corrente && !scaduto ? iso(new Date(new Date(corrente.scadenza).getTime() + 86400000)) : iso(new Date());
    const tipo = rinnovo && corrente ? corrente.tipo : "Mensile";
    const mesi = TIPI.find((t) => t.tipo === tipo)?.mesi ?? 1;
    setForm({ tipo, inizio: inizioVero, scadenza: piuMesi(inizioVero, mesi), importo: rinnovo && corrente?.importo ? String(corrente.importo) : "", pagato: false });
  }

  async function salva() {
    if (!form) return;
    setSalvando(true);
    setErrore(null);
    try {
      await api(`/api/clienti/${clienteId}/abbonamenti`, { method: "POST", json: form });
      setForm(null);
      onCambio();
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function aggiorna(a: Abbonamento, patch: Partial<Abbonamento>) {
    await api(`/api/abbonamenti/${a.id}`, { method: "PATCH", json: patch }).catch((e) => setErrore(e.message));
    onCambio();
  }

  async function elimina(a: Abbonamento) {
    if (!confirm(`Eliminare l'abbonamento ${a.tipo} con scadenza ${new Date(a.scadenza).toLocaleDateString("it-IT")}?`)) return;
    await api(`/api/abbonamenti/${a.id}`, { method: "DELETE" }).catch((e) => setErrore(e.message));
    onCambio();
  }

  async function promemoria(a: Abbonamento) {
    try {
      const r = await api<{ link: string | null }>(`/api/abbonamenti/${a.id}/promemoria`);
      if (!r.link) return setErrore("Manca il numero di telefono del cliente: aggiungilo nei dati qui a sinistra.");
      window.open(r.link, "_blank");
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CreditCard className="h-5 w-5 text-brand-600" /> Abbonamento
        </h2>
        <div className="flex gap-2">
          {corrente && (
            <Bottone variante="secondario" icona={<RefreshCw className="h-4 w-4" />} onClick={() => nuovo(true)}>
              Rinnova
            </Bottone>
          )}
          <Bottone icona={<Plus className="h-4 w-4" />} onClick={() => nuovo(false)}>
            Nuovo
          </Bottone>
        </div>
      </div>

      {form && (
        <div className="mb-4 rounded-xl bg-slate-50 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label>
              <span className="etichetta">Tipo</span>
              <input
                className="campo"
                list="tipi-abbonamento"
                value={form.tipo}
                onChange={(e) => {
                  const t = TIPI.find((x) => x.tipo === e.target.value);
                  setForm({ ...form, tipo: e.target.value, ...(t ? { scadenza: piuMesi(form.inizio, t.mesi) } : {}) });
                }}
              />
              <datalist id="tipi-abbonamento">
                {TIPI.map((t) => (
                  <option key={t.tipo} value={t.tipo} />
                ))}
              </datalist>
            </label>
            <label>
              <span className="etichetta">Inizio</span>
              <input type="date" className="campo" value={form.inizio} onChange={(e) => setForm({ ...form, inizio: e.target.value })} />
            </label>
            <label>
              <span className="etichetta">Scadenza</span>
              <input type="date" className="campo" value={form.scadenza} onChange={(e) => setForm({ ...form, scadenza: e.target.value })} />
            </label>
            <label>
              <span className="etichetta">Importo (€)</span>
              <input className="campo" inputMode="decimal" value={form.importo} onChange={(e) => setForm({ ...form, importo: e.target.value })} />
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.pagato} onChange={(e) => setForm({ ...form, pagato: e.target.checked })} />
            <span className="font-medium">Già pagato</span>
          </label>
          <div className="mt-3 flex gap-2">
            <Bottone grande caricamento={salvando} onClick={salva}>
              Salva abbonamento
            </Bottone>
            <Bottone variante="secondario" onClick={() => setForm(null)}>
              Annulla
            </Bottone>
          </div>
        </div>
      )}
      {errore && (
        <div className="mb-3">
          <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
            {errore}
          </Avviso>
        </div>
      )}

      {abbonamenti.length === 0 && !form && <p className="text-sm text-slate-500">Nessun abbonamento registrato.</p>}
      <div className="divide-y divide-slate-100">
        {abbonamenti.map((a, i) => {
          const s = stato(a);
          return (
            <div key={a.id} className={`group flex flex-wrap items-center gap-2 py-2.5 ${i > 0 ? "opacity-70" : ""}`}>
              <div className="min-w-[10rem] flex-1">
                <div className="font-semibold">
                  {a.tipo}
                  {a.importo ? <span className="font-normal text-slate-500"> · {a.importo.toFixed(2)} €</span> : null}
                </div>
                <div className="text-sm text-slate-500">
                  {new Date(a.inizio).toLocaleDateString("it-IT")} → {new Date(a.scadenza).toLocaleDateString("it-IT")}
                </div>
              </div>
              {i === 0 && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.classe}`}>{s.testo}</span>}
              <button
                onClick={() => aggiorna(a, { pagato: !a.pagato })}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${a.pagato ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                title="Clicca per cambiare"
              >
                {a.pagato ? <Check className="h-3.5 w-3.5" /> : null}
                {a.pagato ? "Pagato" : "Da pagare"}
              </button>
              {i === 0 && (
                <button onClick={() => promemoria(a)} className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50" title="Promemoria su WhatsApp">
                  <MessageCircle className="h-5 w-5" />
                </button>
              )}
              <button className="p-1 text-slate-300 opacity-0 hover:text-red-600 group-hover:opacity-100" onClick={() => elimina(a)} aria-label="Elimina abbonamento">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
