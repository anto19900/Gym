"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, Download, Copy, Trash2, Save, Sparkles, ChevronDown, ChevronUp, StickyNote, Check, Pencil, X, FileDown, Share2, AlertTriangle, LayoutTemplate, UserPlus } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { SchedaEditor } from "@/components/SchedaEditor";
import { InviaScheda } from "@/components/InviaScheda";
import { SalvaModello } from "@/components/Modelli";
import { Misure, type Misura } from "@/components/cliente/Misure";
import { Abbonamenti, type Abbonamento } from "@/components/cliente/Abbonamenti";
import { Privacy } from "@/components/cliente/Privacy";
import { api, scaricaFile } from "@/lib/client-fetch";
import type { Scheda } from "@/lib/scheda-schema";

type SchedaArchivio = {
  id: string;
  titolo: string;
  obiettivo: string;
  durataSettimane: number;
  noteInterne: string;
  createdAt: string;
  contenuto: Scheda;
  danneggiata?: boolean;
};
type Cliente = {
  id: string;
  nome: string;
  cognome: string;
  eta: number | null;
  sesso: string | null;
  altezza: number | null;
  peso: number | null;
  obiettivo: string | null;
  giorniSettimana: number | null;
  problematiche: string;
  note: string;
  telefono: string;
  email: string;
  consensoPrivacy: boolean;
  consensoData: string | null;
  schede: SchedaArchivio[];
  misure: Misura[];
  abbonamenti: Abbonamento[];
};

export default function ClientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [c, setC] = useState<Cliente | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errore, setErrore] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carica = useCallback(() => {
    api<Cliente>(`/api/clienti/${id}`)
      .then((d) => {
        setC(d);
        setForm({
          nome: d.nome,
          cognome: d.cognome,
          eta: d.eta?.toString() ?? "",
          sesso: d.sesso ?? "",
          altezza: d.altezza?.toString() ?? "",
          peso: d.peso?.toString() ?? "",
          obiettivo: d.obiettivo ?? "",
          giorniSettimana: d.giorniSettimana?.toString() ?? "",
          problematiche: d.problematiche,
          note: d.note,
          telefono: d.telefono,
          email: d.email,
        });
      })
      .catch((e) => setErrore(e.message));
  }, [id]);

  useEffect(carica, [carica]);

  async function salvaAnagrafica() {
    setSalvando(true);
    setErrore(null);
    try {
      const n = (v: string) => (v.trim() === "" ? null : v.replace(",", "."));
      await api(`/api/clienti/${id}`, {
        method: "PUT",
        json: {
          ...form,
          eta: n(form.eta),
          altezza: n(form.altezza),
          peso: n(form.peso),
          giorniSettimana: n(form.giorniSettimana),
          sesso: form.sesso || null,
          obiettivo: form.obiettivo || null,
        },
      });
      setOk("Dati del cliente aggiornati.");
      setTimeout(() => setOk(null), 3000);
      carica();
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }


  if (!c) return <div className="p-8 text-slate-400">{errore ?? "Caricamento…"}</div>;

  const campo = (k: string, etichetta: string, tipo = "text") => (
    <label>
      <span className="etichetta">{etichetta}</span>
      <input className="campo" type={tipo} value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <Link href="/clienti" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Tutti i clienti
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-slate-900">
          {c.nome} {c.cognome}
        </h1>
        <Link href={`/nuova-scheda?cliente=${c.id}`}>
          <Bottone grande icona={<Sparkles className="h-5 w-5" />}>Nuova scheda per {c.nome}</Bottone>
        </Link>
      </div>

      <div className="space-y-3">
        {errore && <Avviso tipo="errore" onChiudi={() => setErrore(null)}>{errore}</Avviso>}
        {ok && <Avviso tipo="successo">{ok}</Avviso>}
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Anagrafica e privacy */}
        <div className="space-y-6">
        <Card className="h-fit">
          <h2 className="mb-4 text-lg font-bold">Dati del cliente</h2>
          <div className="grid grid-cols-2 gap-3">
            {campo("nome", "Nome")}
            {campo("cognome", "Cognome")}
            {campo("eta", "Età", "number")}
            <label>
              <span className="etichetta">Sesso</span>
              <select className="campo" value={form.sesso} onChange={(e) => setForm({ ...form, sesso: e.target.value })}>
                <option value="">—</option>
                <option value="M">Uomo</option>
                <option value="F">Donna</option>
              </select>
            </label>
            {campo("altezza", "Altezza (cm)", "number")}
            {campo("peso", "Peso (kg)")}
            <div className="col-span-2">{campo("obiettivo", "Obiettivo")}</div>
            {campo("giorniSettimana", "Giorni/settimana", "number")}
            {campo("telefono", "Telefono")}
            <div className="col-span-2">{campo("email", "Email", "email")}</div>
            <label className="col-span-2">
              <span className="etichetta">Problematiche / note mediche</span>
              <textarea className="campo" rows={3} value={form.problematiche} onChange={(e) => setForm({ ...form, problematiche: e.target.value })} />
            </label>
            <label className="col-span-2">
              <span className="etichetta">Note</span>
              <textarea className="campo" rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Bottone grande className="flex-1" icona={<Save className="h-5 w-5" />} caricamento={salvando} onClick={salvaAnagrafica}>
              Salva dati
            </Bottone>
          </div>
        </Card>

        <Privacy cliente={c} onCambio={carica} onErrore={setErrore} onEliminato={() => router.push("/clienti")} />
        </div>

        {/* Abbonamento, misure e storico schede */}
        <div className="min-w-0 space-y-6">
          <Abbonamenti clienteId={c.id} abbonamenti={c.abbonamenti} onCambio={carica} />
          <Misure clienteId={c.id} misure={c.misure} onCambio={carica} />
          <h2 className="text-lg font-bold">Storico schede ({c.schede.length})</h2>
          {c.schede.length === 0 ? (
            <Card className="py-10 text-center text-slate-500">Nessuna scheda ancora per questo cliente.</Card>
          ) : (
            <div className="space-y-4">
              {c.schede.map((s, i) => (
                <SchedaCard key={s.id} s={s} clienteId={c.id} recente={i === 0} onErrore={setErrore} onEliminata={carica} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SchedaCard({
  s,
  clienteId,
  recente,
  onErrore,
  onEliminata,
}: {
  s: SchedaArchivio;
  clienteId: string;
  recente: boolean;
  onErrore: (m: string) => void;
  onEliminata: () => void;
}) {
  const [dati, setDati] = useState(s);
  const [invio, setInvio] = useState(false);
  const [modello, setModello] = useState(false);
  const [copia, setCopia] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // La scheda più recente si apre subito, così è pronta da consultare o modificare
  const [aperta, setAperta] = useState(recente);
  const [bozza, setBozza] = useState<Scheda | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvataOk, setSalvataOk] = useState(false);
  const [note, setNote] = useState(s.noteInterne);
  const modificata = bozza !== null && JSON.stringify(bozza) !== JSON.stringify(dati.contenuto);

  // Avvisa se si chiude la pagina con modifiche non salvate
  useEffect(() => {
    if (!modificata) return;
    const avvisa = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avvisa);
    return () => window.removeEventListener("beforeunload", avvisa);
  }, [modificata]);

  function iniziaModifica() {
    setBozza(structuredClone(dati.contenuto));
    setAperta(true);
    setSalvataOk(false);
  }

  function annulla() {
    if (modificata && !confirm("Annullare le modifiche non salvate?")) return;
    setBozza(null);
  }

  async function salvaModifiche(scarica: boolean) {
    if (!bozza) return;
    setSalvando(true);
    try {
      const aggiornata = await api<SchedaArchivio>(`/api/schede/${s.id}`, { method: "PATCH", json: { contenuto: bozza } });
      setDati({ ...dati, ...aggiornata, noteInterne: note });
      setBozza(null);
      setSalvataOk(true);
      setTimeout(() => setSalvataOk(false), 3000);
      if (scarica) await scaricaFile(`/api/schede/${s.id}/pdf?download=1`);
    } catch (e) {
      onErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }
  const [noteSalvate, setNoteSalvate] = useState(false);

  async function salvaNote() {
    if (note === s.noteInterne) return;
    try {
      await api(`/api/schede/${s.id}`, { method: "PATCH", json: { noteInterne: note } });
      s.noteInterne = note;
      setNoteSalvate(true);
      setTimeout(() => setNoteSalvate(false), 2000);
    } catch (e) {
      onErrore((e as Error).message);
    }
  }

  async function elimina() {
    if (!confirm(`Eliminare la scheda «${dati.titolo}»?`)) return;
    try {
      await api(`/api/schede/${s.id}`, { method: "DELETE" });
      onEliminata();
    } catch (e) {
      onErrore((e as Error).message);
    }
  }

  const pdf = (download: boolean) => scaricaFile(`/api/schede/${s.id}/pdf${download ? "?download=1" : ""}`, undefined, !download).catch((e) => onErrore(e.message));

  return (
    <Card className={`p-5 ${recente ? "border-brand-500/40 ring-1 ring-brand-100" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900">{dati.titolo}</h3>
            {recente && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">Più recente</span>}
          </div>
          <div className="text-sm text-slate-500">
            {new Date(dati.createdAt).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })} · {dati.durataSettimane} settimane ·{" "}
            {dati.contenuto.giorniAllenamento.length} giorni{dati.obiettivo ? ` · ${dati.obiettivo}` : ""}
          </div>
        </div>
        {salvataOk && (
          <span className="flex items-center gap-1 text-sm font-semibold text-emerald-600">
            <Check className="h-4 w-4" /> Modifiche salvate
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {!bozza && (
          <Bottone icona={<Pencil className="h-4 w-4" />} onClick={iniziaModifica}>
            Modifica
          </Bottone>
        )}
        <Bottone variante="secondario" icona={<Eye className="h-4 w-4" />} onClick={() => pdf(false)}>
          Visualizza PDF
        </Bottone>
        <Bottone variante="secondario" icona={<Download className="h-4 w-4" />} onClick={() => pdf(true)}>
          Scarica
        </Bottone>
        <Bottone variante="secondario" icona={<Share2 className="h-4 w-4" />} onClick={() => setInvio(true)} disabled={s.danneggiata}>
          Invia
        </Bottone>
        <Link href={`/nuova-scheda?cliente=${clienteId}&rinnova=${s.id}`}>
          <Bottone variante="secondario" icona={<Copy className="h-4 w-4" />}>Duplica e Rinnova</Bottone>
        </Link>
        {!bozza && (
          <Bottone variante="fantasma" icona={aperta ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />} onClick={() => setAperta(!aperta)}>
            {aperta ? "Nascondi" : "Dettagli"}
          </Bottone>
        )}
        <Bottone variante="fantasma" icona={<LayoutTemplate className="h-4 w-4" />} onClick={() => setModello(true)} disabled={s.danneggiata}>
          Salva come modello
        </Bottone>
        <Bottone variante="fantasma" icona={<UserPlus className="h-4 w-4" />} onClick={() => setCopia(true)} disabled={s.danneggiata}>
          Copia su altro cliente
        </Bottone>
        <Bottone variante="fantasma" className="ml-auto text-red-500" icona={<Trash2 className="h-4 w-4" />} onClick={elimina} aria-label="Elimina scheda" />
      </div>

      {s.danneggiata && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4" /> Questa scheda è danneggiata e non può essere aperta. Puoi eliminarla o ripristinare un backup.
        </div>
      )}
      {invio && <InviaScheda schedaId={s.id} onChiudi={() => setInvio(false)} />}
      {modello && (
        <SalvaModello
          scheda={dati.contenuto}
          onChiudi={(nome) => {
            setModello(false);
            if (nome) setMsg(`Modello «${nome}» salvato.`);
          }}
        />
      )}
      {copia && (
        <CopiaSuCliente
          schedaId={s.id}
          esclusoId={clienteId}
          onChiudi={(esito) => {
            setCopia(false);
            if (esito) setMsg(esito);
          }}
        />
      )}
      {msg && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <Check className="h-4 w-4" /> {msg}
          <button className="ml-auto text-emerald-700" onClick={() => setMsg(null)} aria-label="Chiudi">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <label className="mt-4 block">
        <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500">
          <StickyNote className="h-3.5 w-3.5" /> Note interne (non stampate)
          {noteSalvate && (
            <span className="flex items-center gap-0.5 normal-case text-emerald-600">
              <Check className="h-3.5 w-3.5" /> salvate
            </span>
          )}
        </span>
        <textarea
          className="w-full rounded-lg border border-slate-200 bg-amber-50/50 px-3 py-2 text-sm outline-none focus:border-amber-400"
          rows={2}
          placeholder="Es. progressi, sensazioni del cliente, cosa cambiare nel prossimo ciclo…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={salvaNote}
        />
      </label>

      {bozza ? (
        <div className="mt-4">
          {/* Barra di salvataggio sempre visibile durante la modifica */}
          <div className="sticky top-0 z-10 -mx-1 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-500/30 bg-brand-50/95 px-3 py-2 backdrop-blur">
            <span className="mr-auto flex items-center gap-1.5 text-sm font-medium text-brand-700">
              <Pencil className="h-4 w-4" />
              {modificata ? "Modifiche non salvate — clicca sui testi per cambiarli" : "Clicca su qualsiasi testo per modificarlo"}
            </span>
            <Bottone variante="fantasma" icona={<X className="h-4 w-4" />} onClick={annulla} disabled={salvando}>
              Annulla
            </Bottone>
            <Bottone variante="secondario" icona={<FileDown className="h-4 w-4" />} caricamento={salvando} disabled={!modificata} onClick={() => salvaModifiche(true)}>
              Salva e scarica PDF
            </Bottone>
            <Bottone icona={<Save className="h-4 w-4" />} caricamento={salvando} disabled={!modificata} onClick={() => salvaModifiche(false)}>
              Salva modifiche
            </Bottone>
          </div>
          <SchedaEditor scheda={bozza} onChange={setBozza} />
        </div>
      ) : (
        aperta && (
          <div className="mt-4 cursor-pointer" onDoubleClick={iniziaModifica} title="Doppio clic per modificare">
            <SchedaEditor scheda={dati.contenuto} solaLettura />
          </div>
        )
      )}
    </Card>
  );
}

/** Copia una scheda su un altro cliente (es. amici o coppie che si allenano insieme). */
function CopiaSuCliente({ schedaId, esclusoId, onChiudi }: { schedaId: string; esclusoId: string; onChiudi: (esito?: string) => void }) {
  const [clienti, setClienti] = useState<{ id: string; nome: string; cognome: string }[]>([]);
  const [q, setQ] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  useEffect(() => {
    api<{ id: string; nome: string; cognome: string }[]>("/api/clienti").then((l) => setClienti(l.filter((c) => c.id !== esclusoId))).catch((e) => setErrore(e.message));
  }, [esclusoId]);
  const filtrati = clienti.filter((c) => `${c.nome} ${c.cognome}`.toLowerCase().includes(q.toLowerCase())).slice(0, 30);

  async function copia(c: { id: string; nome: string; cognome: string }) {
    try {
      const r = await api<{ clienteId: string; avvisoProblematiche: boolean }>(`/api/schede/${schedaId}/duplica`, { method: "POST", json: { clienteId: c.id } });
      onChiudi(
        `Scheda copiata su ${c.nome} ${c.cognome}.${r.avvisoProblematiche ? " Attenzione: questo cliente ha problematiche fisiche registrate, controlla gli esercizi." : ""}`,
      );
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => onChiudi()}>
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-3 text-xl font-bold">Copia la scheda su…</h2>
        <input className="campo mb-3" placeholder="Cerca cliente…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        {errore && <Avviso tipo="errore">{errore}</Avviso>}
        <div className="divide-y divide-slate-100">
          {filtrati.map((c) => (
            <button key={c.id} onClick={() => copia(c)} className="block w-full px-2 py-3 text-left font-medium hover:bg-slate-50">
              {c.cognome} {c.nome}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
