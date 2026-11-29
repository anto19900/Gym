"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserPlus, ChevronRight, FileText, X, FileSpreadsheet, Upload, ShieldAlert } from "lucide-react";
import { Bottone, Avviso, Card, Intestazione } from "@/components/ui";
import { api } from "@/lib/client-fetch";

type Riga = {
  id: string;
  nome: string;
  cognome: string;
  eta: number | null;
  obiettivo: string | null;
  problematiche: string;
  consensoPrivacy: boolean;
  _count: { schede: number };
  schede: { createdAt: string; titolo: string }[];
  abbonamenti: { scadenza: string; pagato: boolean }[];
};

export default function ClientiPage() {
  const [q, setQ] = useState("");
  const [clienti, setClienti] = useState<Riga[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [nuovo, setNuovo] = useState(false);
  const [importa, setImporta] = useState(false);
  const [soloPrivacy, setSoloPrivacy] = useState(false);
  useEffect(() => {
    setSoloPrivacy(new URLSearchParams(window.location.search).get("filtro") === "privacy");
  }, []);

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
          <div className="flex flex-wrap gap-2">
            <Bottone grande variante="secondario" icona={<FileSpreadsheet className="h-5 w-5" />} onClick={() => setImporta(true)}>
              Importa da Excel
            </Bottone>
            <Bottone grande icona={<UserPlus className="h-5 w-5" />} onClick={() => setNuovo(true)}>
              Nuovo cliente
            </Bottone>
          </div>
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
      {importa && (
        <ImportaClienti
          onChiudi={(fatto) => {
            setImporta(false);
            if (fatto) api<Riga[]>(`/api/clienti?q=${encodeURIComponent(q)}`).then(setClienti).catch(() => {});
          }}
        />
      )}
      {soloPrivacy && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ShieldAlert className="h-4 w-4" /> Mostro solo i clienti senza consenso privacy registrato.
          <button className="ml-auto font-semibold underline" onClick={() => setSoloPrivacy(false)}>
            Mostra tutti
          </button>
        </div>
      )}

      {clienti === null ? (
        <div className="py-12 text-center text-slate-400">Caricamento…</div>
      ) : clienti.length === 0 ? (
        <Card className="py-12 text-center text-slate-500">
          {q ? "Nessun cliente trovato con questo nome." : "Nessun cliente ancora. Creane uno o genera la prima scheda!"}
        </Card>
      ) : (
        <div className="grid gap-3">
          {clienti.filter((c) => !soloPrivacy || !c.consensoPrivacy).map((c) => (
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
                <div className="mb-0.5 flex flex-wrap gap-1.5">
                  {!c.consensoPrivacy && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">privacy da firmare</span>}
                  {c.abbonamenti[0] && new Date(c.abbonamenti[0].scadenza) < new Date() && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">abbonamento scaduto</span>
                  )}
                  {c.abbonamenti[0] && !c.abbonamenti[0].pagato && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">da pagare</span>}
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
  const [consenso, setConsenso] = useState(false);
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
          consensoPrivacy: consenso,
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
          <label className="flex items-center gap-3 sm:col-span-2">
            <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={consenso} onChange={(e) => setConsenso(e.target.checked)} />
            <span className="text-sm font-medium">Ha firmato il consenso al trattamento dei dati (anche sanitari)</span>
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

type RigaImport = {
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  eta: number | null;
  altezza: number | null;
  peso: number | null;
  obiettivo: string;
  problematiche: string;
  note: string;
  giaPresente: boolean;
};

/** Importazione clienti da Excel/CSV con anteprima: riconosce le colonne e salta i doppioni. */
function ImportaClienti({ onChiudi }: { onChiudi: (fatto?: boolean) => void }) {
  const [righe, setRighe] = useState<RigaImport[] | null>(null);
  const [colonne, setColonne] = useState<string[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [esito, setEsito] = useState<string | null>(null);
  const [lavoro, setLavoro] = useState(false);

  async function leggi(file: File | undefined) {
    if (!file) return;
    setLavoro(true);
    setErrore(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await api<{ righe: RigaImport[]; colonne: string[] }>("/api/clienti/importa", { method: "POST", body: fd });
      setRighe(r.righe);
      setColonne(r.colonne);
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setLavoro(false);
    }
  }

  async function conferma() {
    if (!righe) return;
    setLavoro(true);
    try {
      const r = await api<{ importati: number; saltati: number }>("/api/clienti/importa", {
        method: "POST",
        json: { righe: righe.filter((x) => !x.giaPresente).map(({ giaPresente: _g, ...x }) => x) },
      });
      setEsito(`${r.importati} clienti importati${r.saltati ? `, ${r.saltati} saltati perché già presenti o doppi` : ""}.`);
      setRighe(null);
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setLavoro(false);
    }
  }

  const nuovi = righe?.filter((r) => !r.giaPresente).length ?? 0;
  const NOMI_COLONNE: Record<string, string> = { nominativo: "nome e cognome", nascita: "data di nascita", eta: "età" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <Card className="max-h-[90vh] w-full max-w-4xl overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Importa clienti da Excel o CSV</h2>
          <button onClick={() => onChiudi(!!esito)} className="rounded-lg p-1 hover:bg-slate-100" aria-label="Chiudi">
            <X className="h-5 w-5" />
          </button>
        </div>
        {esito ? (
          <div className="space-y-4">
            <Avviso tipo="successo">{esito}</Avviso>
            <Bottone grande onClick={() => onChiudi(true)}>
              Fatto
            </Bottone>
          </div>
        ) : !righe ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Il file deve avere una riga di intestazione. Colonne riconosciute: <b>Nome</b>, <b>Cognome</b> (o «Nome e cognome»), Telefono/Cellulare, Email, Età o Data di
              nascita, Altezza, Peso, Obiettivo, Problematiche, Note. I clienti già presenti (stesso nome e cognome) vengono saltati.
            </p>
            <label className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-10 hover:bg-slate-50 ${lavoro ? "pointer-events-none opacity-60" : ""}`}>
              <Upload className="h-8 w-8 text-slate-400" />
              <span className="font-semibold">{lavoro ? "Lettura in corso…" : "Scegli il file (.xlsx o .csv)"}</span>
              <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => leggi(e.target.files?.[0])} />
            </label>
            {errore && <Avviso tipo="errore">{errore}</Avviso>}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Colonne riconosciute: <b>{colonne.map((c) => NOMI_COLONNE[c] ?? c).join(", ")}</b>. Trovati {righe.length} clienti: <b>{nuovi} nuovi</b>
              {righe.length - nuovi > 0 ? `, ${righe.length - nuovi} già presenti (saltati)` : ""}.
            </p>
            <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Nome</th>
                    <th className="px-3 py-2">Cognome</th>
                    <th className="px-3 py-2">Telefono</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Età</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {righe.slice(0, 200).map((r, i) => (
                    <tr key={i} className={`border-t border-slate-100 ${r.giaPresente ? "text-slate-400" : ""}`}>
                      <td className="px-3 py-1.5">{r.nome}</td>
                      <td className="px-3 py-1.5">{r.cognome}</td>
                      <td className="px-3 py-1.5">{r.telefono}</td>
                      <td className="px-3 py-1.5">{r.email}</td>
                      <td className="px-3 py-1.5">{r.eta ?? ""}</td>
                      <td className="px-3 py-1.5 text-xs">{r.giaPresente ? "già presente" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {errore && <Avviso tipo="errore">{errore}</Avviso>}
            <div className="flex gap-2">
              <Bottone grande caricamento={lavoro} disabled={nuovi === 0} onClick={conferma}>
                Importa {nuovi} clienti
              </Bottone>
              <Bottone variante="secondario" onClick={() => setRighe(null)}>
                Scegli un altro file
              </Bottone>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
