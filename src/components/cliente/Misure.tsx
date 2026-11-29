"use client";

import { useState } from "react";
import { Plus, Trash2, TrendingDown, TrendingUp, Minus, Ruler } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";
import { GraficoMisure } from "./GraficoMisure";

export type Misura = {
  id: string;
  data: string;
  peso: number | null;
  grasso: number | null;
  vita: number | null;
  fianchi: number | null;
  petto: number | null;
  braccio: number | null;
  coscia: number | null;
  note: string;
};

const CAMPI = [
  { k: "peso", etichetta: "Peso", unita: "kg" },
  { k: "grasso", etichetta: "Massa grassa", unita: "%" },
  { k: "vita", etichetta: "Vita", unita: "cm" },
  { k: "fianchi", etichetta: "Fianchi", unita: "cm" },
  { k: "petto", etichetta: "Petto", unita: "cm" },
  { k: "braccio", etichetta: "Braccio", unita: "cm" },
  { k: "coscia", etichetta: "Coscia", unita: "cm" },
] as const;
type Chiave = (typeof CAMPI)[number]["k"];

const oggiIso = () => new Date().toISOString().slice(0, 10);

export function Misure({ clienteId, misure, onCambio }: { clienteId: string; misure: Misura[]; onCambio: () => void }) {
  const [form, setForm] = useState<Record<string, string>>({ data: oggiIso() });
  const [aperto, setAperto] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const disponibili = CAMPI.filter((c) => misure.some((m) => m[c.k] != null));
  const [scelta, setScelta] = useState<Chiave>("peso");
  const attiva = disponibili.find((c) => c.k === scelta) ?? disponibili[0];

  async function salva() {
    setSalvando(true);
    setErrore(null);
    try {
      await api(`/api/clienti/${clienteId}/misure`, { method: "POST", json: form });
      setForm({ data: oggiIso() });
      setAperto(false);
      onCambio();
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function elimina(m: Misura) {
    if (!confirm(`Eliminare le misure del ${new Date(m.data).toLocaleDateString("it-IT")}?`)) return;
    await api(`/api/misure/${m.id}`, { method: "DELETE" }).catch((e) => setErrore(e.message));
    onCambio();
  }

  const punti = attiva ? misure.filter((m) => m[attiva.k] != null).map((m) => ({ data: m.data, valore: m[attiva.k] as number })) : [];
  const variazione = punti.length >= 2 ? punti[punti.length - 1].valore - punti[0].valore : null;

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Ruler className="h-5 w-5 text-brand-600" /> Misure e progressi
        </h2>
        <Bottone variante={aperto ? "secondario" : "primario"} icona={<Plus className="h-4 w-4" />} onClick={() => setAperto(!aperto)}>
          {aperto ? "Chiudi" : "Nuove misure"}
        </Bottone>
      </div>

      {aperto && (
        <div className="mb-4 rounded-xl bg-slate-50 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label>
              <span className="etichetta">Data</span>
              <input type="date" className="campo" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} />
            </label>
            {CAMPI.map((c) => (
              <label key={c.k}>
                <span className="etichetta">
                  {c.etichetta} ({c.unita})
                </span>
                <input className="campo" inputMode="decimal" value={form[c.k] ?? ""} onChange={(e) => setForm({ ...form, [c.k]: e.target.value })} />
              </label>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="etichetta">Note</span>
            <input className="campo" value={form.note ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <Bottone grande className="mt-3" caricamento={salvando} onClick={salva}>
            Salva misure
          </Bottone>
        </div>
      )}
      {errore && (
        <div className="mb-3">
          <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
            {errore}
          </Avviso>
        </div>
      )}

      {misure.length === 0 ? (
        <p className="py-4 text-sm text-slate-500">Nessuna misura registrata. Aggiungi peso e circonferenze per vedere i progressi nel tempo.</p>
      ) : (
        <>
          {disponibili.length > 0 && attiva && (
            <>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {disponibili.map((c) => (
                  <button
                    key={c.k}
                    onClick={() => setScelta(c.k)}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${attiva.k === c.k ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                  >
                    {c.etichetta}
                  </button>
                ))}
                {variazione !== null && (
                  <span className="ml-auto flex items-center gap-1 text-sm font-semibold text-slate-700">
                    {variazione < 0 ? <TrendingDown className="h-4 w-4" /> : variazione > 0 ? <TrendingUp className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                    {variazione > 0 ? "+" : ""}
                    {variazione.toFixed(1)} {attiva.unita} dalla prima misura
                  </span>
                )}
              </div>
              {punti.length >= 2 ? (
                <GraficoMisure punti={punti} unita={attiva.unita} />
              ) : (
                <p className="py-3 text-sm text-slate-500">Serve almeno una seconda misura per vedere il grafico.</p>
              )}
            </>
          )}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-2">Data</th>
                  {CAMPI.map((c) => (
                    <th key={c.k} className="py-2 text-right">
                      {c.etichetta}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...misure].reverse().map((m) => (
                  <tr key={m.id} className="group border-b border-slate-100" title={m.note || undefined}>
                    <td className="py-2">{new Date(m.data).toLocaleDateString("it-IT")}</td>
                    {CAMPI.map((c) => (
                      <td key={c.k} className="py-2 text-right tabular-nums">
                        {m[c.k] ?? "—"}
                      </td>
                    ))}
                    <td className="py-2 text-right">
                      <button className="text-slate-300 opacity-0 hover:text-red-600 group-hover:opacity-100" onClick={() => elimina(m)} aria-label="Elimina misura">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
