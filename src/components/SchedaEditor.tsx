"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, ChevronUp, ChevronDown, CalendarDays } from "lucide-react";
import type { Scheda, Giorno, Esercizio } from "@/lib/scheda-schema";

/**
 * Anteprima modificabile della scheda: ogni testo si modifica cliccandoci sopra.
 * L'aspetto ricalca il PDF (intestazione, fascia giorno, tabella esercizi).
 */
export function SchedaEditor({
  scheda,
  onChange,
  colore = "#E11D48",
  coloreSecondario = "#111827",
  solaLettura = false,
}: {
  scheda: Scheda;
  onChange?: (s: Scheda) => void;
  colore?: string;
  coloreSecondario?: string;
  solaLettura?: boolean;
}) {
  const set = (patch: Partial<Scheda>) => onChange?.({ ...scheda, ...patch });
  const setGiorno = (gi: number, patch: Partial<Giorno>) =>
    set({ giorniAllenamento: scheda.giorniAllenamento.map((g, i) => (i === gi ? { ...g, ...patch } : g)) });
  const setEsercizio = (gi: number, ei: number, patch: Partial<Esercizio>) =>
    setGiorno(gi, { esercizi: scheda.giorniAllenamento[gi].esercizi.map((e, i) => (i === ei ? { ...e, ...patch } : e)) });
  const sposta = (gi: number, ei: number, dir: -1 | 1) => {
    const es = [...scheda.giorniAllenamento[gi].esercizi];
    const j = ei + dir;
    if (j < 0 || j >= es.length) return;
    [es[ei], es[j]] = [es[j], es[ei]];
    setGiorno(gi, { esercizi: es });
  };


  const dc = scheda.datiCliente;
  const libreria = useLibreria(!solaLettura);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {libreria.length > 0 && (
        <datalist id="libreria-esercizi">
          {libreria.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      )}
      {/* Intestazione */}
      <div className="border-b-4 px-5 pb-4 pt-5" style={{ borderColor: colore }}>
        <Campo ro={solaLettura}
          valore={scheda.titoloScheda}
          onVal={(v) => set({ titoloScheda: v })}
          placeholder="Titolo scheda"
          className="text-xl font-bold"
        />
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          <Info etichetta="Cliente" testo={`${dc.nome} ${dc.cognome}`} />
          <Info etichetta="Obiettivo" testo={dc.obiettivo} />
          <Info etichetta="Frequenza" testo={`${dc.giorniSettimana} gg/sett.`} />
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-400">Durata (settimane)</div>
            {solaLettura ? (
              <div className="px-1.5 py-1 font-semibold">{scheda.durataSettimane}</div>
            ) : (
              <input
                type="number"
                min={1}
                max={52}
                className="campo-inline font-semibold"
                value={scheda.durataSettimane}
                onChange={(e) => set({ durataSettimane: Math.max(1, Number(e.target.value) || 1) })}
              />
            )}
          </div>
        </div>
        {dc.problematiche && (
          <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <b>Attenzione:</b> {dc.problematiche}
          </div>
        )}
      </div>

      {/* Giornate */}
      <div className="space-y-5 p-5">
        {scheda.giorniAllenamento.map((g, gi) => (
          <div key={gi} className="overflow-hidden rounded-xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-white" style={{ background: coloreSecondario }}>
              <CalendarDays className="h-4 w-4 opacity-70" />
              <div className="min-w-[8rem] flex-1">
                {solaLettura ? (
                  <span className="font-bold">{g.nomeGiorno}</span>
                ) : (
                  <input className="campo-inline font-bold text-white hover:bg-white/10 focus:bg-white/10 focus:text-white" value={g.nomeGiorno} onChange={(e) => setGiorno(gi, { nomeGiorno: e.target.value })} />
                )}
              </div>
              <div className="min-w-[10rem] flex-1">
                {solaLettura ? (
                  <span className="text-sm opacity-90">{g.focusMuscolare}</span>
                ) : (
                  <input className="campo-inline text-right text-sm text-white hover:bg-white/10 focus:bg-white/10" value={g.focusMuscolare} onChange={(e) => setGiorno(gi, { focusMuscolare: e.target.value })} />
                )}
              </div>
              {!solaLettura && (
                <button
                  title="Elimina giornata"
                  className="rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
                  onClick={() => confirm(`Eliminare "${g.nomeGiorno}"?`) && set({ giorniAllenamento: scheda.giorniAllenamento.filter((_, i) => i !== gi) })}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-fixed text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-white" style={{ background: colore }}>
                    <th className="w-8 px-2 py-1.5">#</th>
                    <th className="w-[34%] px-2 py-1.5">Esercizio</th>
                    <th className="w-16 px-2 py-1.5 text-center">Serie</th>
                    <th className="w-24 px-2 py-1.5 text-center">Ripetiz.</th>
                    <th className="w-20 px-2 py-1.5 text-center">Recup.</th>
                    <th className="px-2 py-1.5">Note tecniche</th>
                    {!solaLettura && <th className="w-20" />}
                  </tr>
                </thead>
                <tbody>
                  {g.esercizi.map((e, ei) => (
                    <tr key={ei} className="group border-t border-slate-100 odd:bg-white even:bg-slate-50/60">
                      <td className="px-2 text-slate-400">{ei + 1}</td>
                      <td className="px-1">
                        <Campo ro={solaLettura} valore={e.nome} onVal={(v) => setEsercizio(gi, ei, { nome: v })} className="font-semibold" placeholder="Nome esercizio" list="libreria-esercizi" />
                      </td>
                      <td className="px-1">
                        <Campo ro={solaLettura} valore={e.serie} onVal={(v) => setEsercizio(gi, ei, { serie: v })} className="text-center" />
                      </td>
                      <td className="px-1">
                        <Campo ro={solaLettura} valore={e.ripetizioni} onVal={(v) => setEsercizio(gi, ei, { ripetizioni: v })} className="text-center" />
                      </td>
                      <td className="px-1">
                        <Campo ro={solaLettura} valore={e.recupero} onVal={(v) => setEsercizio(gi, ei, { recupero: v })} className="text-center" />
                      </td>
                      <td className="px-1">
                        <Campo ro={solaLettura} valore={e.noteTecniche} onVal={(v) => setEsercizio(gi, ei, { noteTecniche: v })} className="text-slate-600" placeholder="—" />
                      </td>
                      {!solaLettura && (
                        <td className="whitespace-nowrap px-1 text-right opacity-30 transition group-hover:opacity-100">
                          <button title="Sposta su" className="p-0.5 hover:text-slate-900" onClick={() => sposta(gi, ei, -1)}>
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button title="Sposta giù" className="p-0.5 hover:text-slate-900" onClick={() => sposta(gi, ei, 1)}>
                            <ChevronDown className="h-4 w-4" />
                          </button>
                          <button
                            title="Elimina esercizio"
                            className="p-0.5 text-red-500 hover:text-red-700"
                            onClick={() => setGiorno(gi, { esercizi: g.esercizi.filter((_, i) => i !== ei) })}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!solaLettura && (
              <button
                className="flex w-full items-center justify-center gap-1.5 border-t border-dashed border-slate-200 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                onClick={() =>
                  setGiorno(gi, { esercizi: [...g.esercizi, { nome: "", serie: "3", ripetizioni: "10", recupero: "60\"", noteTecniche: "" }] })
                }
              >
                <Plus className="h-4 w-4" /> Aggiungi esercizio
              </button>
            )}
          </div>
        ))}

        {!solaLettura && (
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 py-3 font-medium text-slate-500 hover:border-slate-300 hover:text-slate-800"
            onClick={() =>
              set({
                giorniAllenamento: [
                  ...scheda.giorniAllenamento,
                  { nomeGiorno: `Giorno ${scheda.giorniAllenamento.length + 1}`, focusMuscolare: "", esercizi: [] },
                ],
              })
            }
          >
            <Plus className="h-5 w-5" /> Aggiungi giornata
          </button>
        )}

        <div>
          <div className="mb-1 text-sm font-bold text-slate-700">Note generali</div>
          {solaLettura ? (
            <p className="whitespace-pre-wrap text-sm text-slate-700">{scheda.noteGenerali}</p>
          ) : (
            <textarea
              className="campo-inline min-h-[80px] text-sm"
              value={scheda.noteGenerali}
              onChange={(e) => set({ noteGenerali: e.target.value })}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ etichetta, testo }: { etichetta: string; testo: string }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase text-slate-400">{etichetta}</div>
      <div className="px-1.5 py-1 font-semibold">{testo || "—"}</div>
    </div>
  );
}

let cacheLibreria: string[] | null = null;

/** Nomi degli esercizi della libreria, per suggerirli mentre si scrive. */
function useLibreria(attivo: boolean) {
  const [nomi, setNomi] = useState<string[]>(cacheLibreria ?? []);
  useEffect(() => {
    if (!attivo || cacheLibreria) return;
    fetch("/api/esercizi?attivi=1")
      .then((r) => (r.ok ? r.json() : []))
      .then((l: { nome: string }[]) => {
        cacheLibreria = l.map((e) => e.nome);
        setNomi(cacheLibreria);
      })
      .catch(() => {});
  }, [attivo]);
  return nomi;
}

function Campo({
  valore,
  onVal,
  className = "",
  placeholder,
  ro,
  list,
}: {
  valore: string;
  onVal: (v: string) => void;
  className?: string;
  placeholder?: string;
  ro?: boolean;
  list?: string;
}) {
  if (ro) return <span className={`block px-1.5 py-1 ${className}`}>{valore || <span className="text-slate-300">—</span>}</span>;
  return <input className={`campo-inline ${className}`} value={valore} placeholder={placeholder} list={list} onChange={(e) => onVal(e.target.value)} />;
}
