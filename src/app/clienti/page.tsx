"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserPlus, ChevronRight, FileText, X } from "lucide-react";
import { Bottone, Avviso, Card, Intestazione } from "@/components/ui";
import { api } from "@/lib/client-fetch";

type Riga = {
  id: string;
  nome: string;
  cognome: string;
  eta: number | null;
  obiettivo: string | null;
  problematiche: string;
  _count: { schede: number };
  schede: { createdAt: string; titolo: string }[];
};

export default function ClientiPage() {
  const [q, setQ] = useState("");
  const [clienti, setClienti] = useState<Riga[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [nuovo, setNuovo] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      api<Riga[]>(`/api/clienti?q=${encodeURIComponent(q)}`)
        .then(setClienti)
        .catch((e) => setErrore(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <Intestazione
        titolo="Clienti e Archivio Schede"
        sottotitolo="Cerca un cliente per vedere i suoi dati e lo storico delle schede"
        azioni={
          <Bottone grande icona={<UserPlus className="h-5 w-5" />} onClick={() => setNuovo(true)}>
            Nuovo cliente
          </Bottone>
        }
      />

      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          className="campo pl-12 text-lg"
          placeholder="Cerca per nome o cognome…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
      </div>

      {errore && <Avviso tipo="errore">{errore}</Avviso>}
      {nuovo && <NuovoCliente onChiudi={() => setNuovo(false)} />}

      {clienti === null ? (
        <div className="py-12 text-center text-slate-400">Caricamento…</div>
      ) : clienti.length === 0 ? (
        <Card className="py-12 text-center text-slate-500">
          {q ? "Nessun cliente trovato con questo nome." : "Nessun cliente ancora. Creane uno o genera la prima scheda!"}
        </Card>
      ) : (
        <div className="grid gap-3">
          {clienti.map((c) => (
            <Link
              key={c.id}
              href={`/clienti/${c.id}`}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-500 hover:shadow-md"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-lg font-bold text-brand-700">
                {c.nome[0]}
                {c.cognome[0]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold text-slate-900">
                  {c.cognome} {c.nome}
                </div>
                <div className="truncate text-sm text-slate-500">
                  {[c.eta && `${c.eta} anni`, c.obiettivo, c.problematiche && `⚠️ ${c.problematiche}`].filter(Boolean).join(" · ") || "—"}
                </div>
              </div>
              <div className="hidden text-right text-sm text-slate-500 sm:block">
                <div className="flex items-center justify-end gap-1 font-semibold text-slate-700">
                  <FileText className="h-4 w-4" /> {c._count.schede} schede
                </div>
                {c.schede[0] && <div>Ultima: {new Date(c.schede[0].createdAt).toLocaleDateString("it-IT")}</div>}
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function NuovoCliente({ onChiudi }: { onChiudi: () => void }) {
  const [f, setF] = useState({ nome: "", cognome: "", eta: "", altezza: "", peso: "", obiettivo: "", giorniSettimana: "", problematiche: "" });
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salva() {
    setSalvando(true);
    setErrore(null);
    try {
      const vuotoNull = (v: string) => (v.trim() === "" ? null : v);
      const c = await api<{ id: string }>("/api/clienti", {
        method: "POST",
        json: {
          ...f,
          eta: vuotoNull(f.eta),
          altezza: vuotoNull(f.altezza),
          peso: vuotoNull(f.peso.replace(",", ".")),
          giorniSettimana: vuotoNull(f.giorniSettimana),
          obiettivo: vuotoNull(f.obiettivo),
        },
      });
      window.location.href = `/clienti/${c.id}`;
    } catch (e) {
      setErrore((e as Error).message);
      setSalvando(false);
    }
  }

  const campo = (k: keyof typeof f, etichetta: string, tipo = "text") => (
    <label>
      <span className="etichetta">{etichetta}</span>
      <input className="campo" type={tipo} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Nuovo cliente</h2>
          <button onClick={onChiudi} className="rounded-lg p-1 hover:bg-slate-100" aria-label="Chiudi">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {campo("nome", "Nome *")}
          {campo("cognome", "Cognome *")}
          {campo("eta", "Età", "number")}
          {campo("giorniSettimana", "Giorni a settimana", "number")}
          {campo("altezza", "Altezza (cm)", "number")}
          {campo("peso", "Peso (kg)")}
          <div className="sm:col-span-2">{campo("obiettivo", "Obiettivo")}</div>
          <label className="sm:col-span-2">
            <span className="etichetta">Problematiche / infortuni</span>
            <textarea className="campo" rows={2} value={f.problematiche} onChange={(e) => setF({ ...f, problematiche: e.target.value })} />
          </label>
        </div>
        {errore && (
          <div className="mt-4">
            <Avviso tipo="errore">{errore}</Avviso>
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Bottone variante="secondario" onClick={onChiudi}>
            Annulla
          </Bottone>
          <Bottone grande caricamento={salvando} onClick={salva} disabled={!f.nome.trim() || !f.cognome.trim()}>
            Salva cliente
          </Bottone>
        </div>
      </Card>
    </div>
  );
}
