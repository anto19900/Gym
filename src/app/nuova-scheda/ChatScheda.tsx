"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Send,
  Sparkles,
  FileDown,
  Eye,
  RotateCcw,
  UserRound,
  Bot,
  Loader2,
  MessageSquare,
  ClipboardList,
  Share2,
  LayoutTemplate,
  History,
  Trash2,
  X,
} from "lucide-react";
import { Bottone, Avviso } from "@/components/ui";
import { SchedaEditor } from "@/components/SchedaEditor";
import { InviaScheda } from "@/components/InviaScheda";
import { SceltaModello, SalvaModello, type VoceModello } from "@/components/Modelli";
import { api, scaricaFile } from "@/lib/client-fetch";
import type { Scheda, DatiRaccolti } from "@/lib/scheda-schema";

type Msg = { role: "user" | "assistant"; content: string };
type ClienteBreve = { id: string; nome: string; cognome: string };
type ClienteCompleto = ClienteBreve & {
  eta: number | null;
  altezza: number | null;
  peso: number | null;
  obiettivo: string | null;
  giorniSettimana: number | null;
  problematiche: string;
  schede: { id: string; titolo: string; createdAt: string; contenuto: Scheda }[];
};
type RispostaChat = { risposta: string; datiCliente: Partial<DatiRaccolti>; mancanti: string[]; scheda: Scheda | null };

const BENVENUTO =
  "Ciao! 👋 Creiamo una nuova scheda.\n\nScrivimi i dati del cliente, anche tutti in un unico messaggio: nome e cognome, età, altezza, peso, obiettivo (es. dimagrimento, massa, ricomposizione), quanti giorni a settimana si allena ed eventuali infortuni o fastidi.\n\nEsempio: «Mario Rossi, 42 anni, 175 cm, 85 kg, vuole dimagrire, 3 giorni, ha mal di schiena»";

const SUGGERIMENTI_MODIFICA = [
  "Aggiungi più lavoro per l'addome",
  "Rendi la scheda più leggera, è un principiante",
  "Sostituisci la leg press con un esercizio a corpo libero",
];

type StatoSalvato = {
  id: string;
  titolo: string;
  clienteId: string | null;
  schedaBaseId: string | null;
  messaggi: Msg[];
  datiRaccolti: Partial<DatiRaccolti>;
  mancanti: string[];
  bozza: Scheda | null;
  schedaSalvataId: string | null;
  inCorso: boolean;
  errore: string | null;
};
type VoceRecente = { id: string; titolo: string; updatedAt: string; inCorso: boolean; haScheda: boolean; salvata: boolean };

const MESSAGGI_INIZIALI: Msg[] = [{ role: "assistant", content: BENVENUTO }];

export function ChatScheda() {
  const router = useRouter();
  const params = useSearchParams();
  const fineChat = useRef<HTMLDivElement>(null);

  const [clienti, setClienti] = useState<ClienteBreve[]>([]);
  const [clienteId, setClienteId] = useState<string>("");
  const [schedaBaseId, setSchedaBaseId] = useState<string | null>(null);
  const [messaggi, setMessaggi] = useState<Msg[]>(MESSAGGI_INIZIALI);
  const [input, setInput] = useState("");
  const [dati, setDati] = useState<Partial<DatiRaccolti>>({});
  const [mancanti, setMancanti] = useState<string[]>(["nome"]);
  const [bozza, setBozza] = useState<Scheda | null>(null);
  const [inAttesa, setInAttesa] = useState(false);
  const [attesaLunga, setAttesaLunga] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvata, setSalvata] = useState<{ id: string; clienteId: string } | null>(null);
  const [colori, setColori] = useState({ primario: "#E11D48", secondario: "#111827" });
  const [vistaMobile, setVistaMobile] = useState<"chat" | "scheda">("chat");
  const [invioAperto, setInvioAperto] = useState<string | null>(null);
  const [sceltaModello, setSceltaModello] = useState(false);
  const [salvaModello, setSalvaModello] = useState(false);
  const [avviso, setAvviso] = useState<string | null>(null);

  // Salvataggio della conversazione nel database
  const [convId, setConvId] = useState<string | null>(null);
  const [caricato, setCaricato] = useState(false);
  const [recenti, setRecenti] = useState<VoceRecente[] | null>(null);
  const convIdRef = useRef<string | null>(null);
  const inAttesaRef = useRef(false);
  const creazioneRef = useRef<Promise<string> | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  convIdRef.current = convId;
  inAttesaRef.current = inAttesa;

  const statoCorrente = () => ({
    clienteId: clienteId || null,
    schedaBaseId,
    messaggi,
    datiRaccolti: dati,
    mancanti,
    bozza,
    schedaSalvataId: salvata?.id ?? null,
  });
  const statoRef = useRef(statoCorrente());
  statoRef.current = statoCorrente();

  /** Mostra una conversazione salvata esattamente com'era. */
  function applica(c: StatoSalvato) {
    fermaPolling();
    setConvId(c.id);
    setClienteId(c.clienteId ?? "");
    setSchedaBaseId(c.schedaBaseId);
    setMessaggi(c.messaggi.length ? c.messaggi : MESSAGGI_INIZIALI);
    setDati(c.datiRaccolti ?? {});
    setMancanti(c.mancanti ?? []);
    setBozza(c.bozza);
    setSalvata(c.schedaSalvataId ? { id: c.schedaSalvataId, clienteId: c.clienteId ?? "" } : null);
    setErrore(c.errore);
    setVistaMobile("chat");
    if (c.inCorso) {
      // L'AI stava ancora rispondendo quando si è cambiata pagina: si attende il risultato
      setInAttesa(true);
      setAttesaLunga(true);
      pollingRef.current = setInterval(async () => {
        try {
          const agg = await api<StatoSalvato>(`/api/conversazioni/${c.id}`);
          if (!agg.inCorso) {
            setInAttesa(false);
            setAttesaLunga(false);
            applica(agg);
            if (agg.bozza) setVistaMobile("scheda");
          }
        } catch {}
      }, 2500);
    } else {
      setInAttesa(false);
      setAttesaLunga(false);
    }
  }

  function fermaPolling() {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = null;
  }

  /** Crea la conversazione nel database la prima volta che serve. */
  async function assicuraConversazione(stato = statoRef.current): Promise<string> {
    if (convIdRef.current) return convIdRef.current;
    if (!creazioneRef.current) {
      creazioneRef.current = api<StatoSalvato>("/api/conversazioni", { method: "POST", json: stato })
        .then((c) => {
          convIdRef.current = c.id;
          setConvId(c.id);
          return c.id;
        })
        .finally(() => {
          creazioneRef.current = null;
        });
    }
    return creazioneRef.current;
  }

  const haContenuto = (st: ReturnType<typeof statoCorrente>) => !!st.clienteId || !!st.bozza || st.messaggi.some((m) => m.role === "user");

  async function salvaOra(keepalive = false) {
    if (inAttesaRef.current) return; // mentre l'AI risponde salva il server
    const st = statoRef.current;
    if (!convIdRef.current) {
      if (haContenuto(st)) await assicuraConversazione(st).catch(() => {});
      return;
    }
    await fetch(`/api/conversazioni/${convIdRef.current}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(st),
      keepalive,
    }).catch(() => {});
  }

  // Salvataggio automatico (con un piccolo ritardo) a ogni modifica
  useEffect(() => {
    if (!caricato) return;
    const t = setTimeout(() => salvaOra(), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caricato, messaggi, dati, mancanti, bozza, clienteId, schedaBaseId, salvata]);

  // Uscendo dalla pagina (cambio menu o chiusura) salva subito le ultime modifiche
  useEffect(() => {
    const allaChiusura = () => void salvaOra(true);
    window.addEventListener("beforeunload", allaChiusura);
    return () => {
      window.removeEventListener("beforeunload", allaChiusura);
      fermaPolling();
      void salvaOra(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Caricamento iniziale: clienti e colori del layout
  useEffect(() => {
    api<ClienteBreve[]>("/api/clienti").then(setClienti).catch(() => {});
    api<{ colorePrimario: string; coloreSecondario: string }>("/api/impostazioni")
      .then((i) => setColori({ primario: i.colorePrimario, secondario: i.coloreSecondario }))
      .catch(() => {});
  }, []);

  // Apertura: ?cliente=…&rinnova=… avvia una nuova conversazione, altrimenti riapre l'ultima
  useEffect(() => {
    const cid = params.get("cliente");
    const rinnova = params.get("rinnova");
    const conv = params.get("conv");
    (async () => {
      if (conv) {
        // Apertura diretta di una bozza (es. dalla pagina Home)
        try {
          await api(`/api/conversazioni/${conv}`, { method: "PUT", json: { chiusa: false } });
          applica(await api<StatoSalvato>(`/api/conversazioni/${conv}`));
        } catch (e) {
          setErrore((e as Error).message);
        }
        router.replace("/nuova-scheda");
      } else if (cid) {
        await selezionaCliente(cid, rinnova);
        router.replace("/nuova-scheda");
      } else {
        try {
          const attiva = await api<StatoSalvato | null>("/api/conversazioni/attiva");
          if (attiva) applica(attiva);
        } catch {}
      }
      setCaricato(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fineChat.current?.scrollIntoView({ behavior: "smooth" });
  }, [messaggi, inAttesa]);

  /** Chiude la conversazione corrente (resta tra le recenti) e ne prepara una vuota. */
  async function chiudiCorrente() {
    await salvaOra();
    const id = convIdRef.current;
    if (id) await api(`/api/conversazioni/${id}`, { method: "PUT", json: { chiusa: true } }).catch(() => {});
    fermaPolling();
    convIdRef.current = null;
    setConvId(null);
    setInAttesa(false);
    setAttesaLunga(false);
  }

  async function reset() {
    await chiudiCorrente();
    setMessaggi(MESSAGGI_INIZIALI);
    setDati({});
    setMancanti(["nome"]);
    setBozza(null);
    setSalvata(null);
    setErrore(null);
    setSchedaBaseId(null);
    setClienteId("");
    setVistaMobile("chat");
  }

  async function apriRecenti() {
    if (recenti) return setRecenti(null);
    try {
      setRecenti(await api<VoceRecente[]>("/api/conversazioni"));
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function riapri(id: string) {
    setRecenti(null);
    if (id === convIdRef.current) return;
    await chiudiCorrente();
    try {
      await api(`/api/conversazioni/${id}`, { method: "PUT", json: { chiusa: false } });
      applica(await api<StatoSalvato>(`/api/conversazioni/${id}`));
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function eliminaRecente(id: string) {
    if (!confirm("Eliminare questa conversazione? Le schede già salvate restano nell'archivio clienti.")) return;
    await api(`/api/conversazioni/${id}`, { method: "DELETE" }).catch(() => {});
    if (id === convIdRef.current) {
      convIdRef.current = null;
      setConvId(null);
      await reset();
    }
    setRecenti((r) => r?.filter((x) => x.id !== id) ?? null);
  }

  async function selezionaCliente(id: string, rinnovaId?: string | null) {
    await chiudiCorrente();
    setErrore(null);
    setBozza(null);
    setSalvata(null);
    setClienteId(id);
    setSchedaBaseId(rinnovaId ?? null);
    if (!id) {
      setMessaggi(MESSAGGI_INIZIALI);
      setDati({});
      setMancanti(["nome"]);
      return;
    }
    try {
      const c = await api<ClienteCompleto>(`/api/clienti/${id}`);
      const d: Partial<DatiRaccolti> = {
        nome: c.nome,
        cognome: c.cognome,
        eta: c.eta,
        altezza: c.altezza,
        peso: c.peso,
        obiettivo: c.obiettivo,
        giorniSettimana: c.giorniSettimana,
        problematiche: c.problematiche || null,
      };
      setDati(d);
      const mancano = [
        !c.eta && "età",
        !c.obiettivo && "obiettivo",
        !c.giorniSettimana && "giorni di allenamento a settimana",
      ].filter(Boolean) as string[];
      setMancanti(mancano);

      const base = rinnovaId ? c.schede.find((s) => s.id === rinnovaId) : null;
      const ultima = c.schede[0];
      let testo: string;
      if (base) {
        testo = `Ho caricato **${c.nome} ${c.cognome}** e la scheda «${base.titolo}» del ${new Date(base.createdAt).toLocaleDateString("it-IT")}.\n\nPreparo il mesociclo successivo? Puoi premere «Genera Scheda PDF» oppure dirmi prima cosa vuoi cambiare (es. «più lavoro sulle gambe», «ora si allena 4 giorni»).`;
      } else {
        testo = `Ho caricato **${c.nome} ${c.cognome}**${c.obiettivo ? ` (obiettivo: ${c.obiettivo.toLowerCase()}` : ""}${c.giorniSettimana ? `, ${c.giorniSettimana} giorni` : ""}${c.obiettivo ? ")" : ""}.${
          c.problematiche ? `\nProblematiche registrate: ${c.problematiche}.` : ""
        }${ultima ? `\nUltima scheda: «${ultima.titolo}» del ${new Date(ultima.createdAt).toLocaleDateString("it-IT")}: terrò conto della progressione.` : ""}\n\n${
          mancano.length ? `Mi dici ${mancano.join(", ")}?` : "È cambiato qualcosa (peso, obiettivo, giorni, fastidi)? Altrimenti premi «Genera Scheda PDF»."
        }`;
      }
      setMessaggi([{ role: "assistant", content: testo }]);
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function invia(testo: string, forza?: "genera", modello?: VoceModello) {
    if (inAttesa) return;
    const t = testo.trim();
    if (!t && !forza) return;
    setErrore(null);
    const nuovi: Msg[] = t
      ? [...messaggi, { role: "user", content: t }]
      : [...messaggi, { role: "user", content: modello ? `Parti dal modello «${modello.nome}» e adattalo al cliente.` : "Genera la scheda." }];
    setMessaggi(nuovi);
    setInput("");
    setInAttesa(true);
    setAttesaLunga(!!forza);
    const timer = setTimeout(() => setAttesaLunga(true), 5000);
    try {
      // La conversazione viene salvata dal server: anche cambiando pagina il risultato non si perde
      const conversazioneId = await assicuraConversazione({ ...statoRef.current, messaggi: nuovi }).catch(() => null);
      const r = await api<RispostaChat>("/api/chat", {
        method: "POST",
        json: {
          conversazioneId,
          messaggi: nuovi,
          clienteId: clienteId || null,
          schedaBaseId,
          bozza,
          datiRaccolti: dati,
          forza: forza ?? null,
          modelloId: modello?.id ?? null,
        },
      });
      setMessaggi([...nuovi, { role: "assistant", content: r.risposta }]);
      setDati(r.datiCliente ?? {});
      setMancanti(r.mancanti ?? []);
      if (r.scheda) {
        setBozza(r.scheda);
        setSalvata(null);
        setVistaMobile("scheda");
      }
    } catch (e) {
      setErrore((e as Error).message);
      // Rimuove il messaggio dalla chat e lo rimette nella casella, così si può riprovare
      setMessaggi(messaggi);
      if (t) setInput(t);
    } finally {
      clearTimeout(timer);
      setInAttesa(false);
      setAttesaLunga(false);
    }
  }

  /** Salva la scheda nello storico del cliente (una sola volta: se già salvata riusa quella). */
  async function salvaScheda(): Promise<{ id: string; clienteId: string } | null> {
    if (!bozza) return null;
    if (salvata) return salvata;
    const r = await api<{ id: string; clienteId: string }>("/api/schede", {
      method: "POST",
      json: { scheda: bozza, clienteId: clienteId || null },
    });
    setSalvata(r);
    setClienteId(r.clienteId);
    api<ClienteBreve[]>("/api/clienti").then(setClienti).catch(() => {});
    return r;
  }

  async function salvaEScarica() {
    setSalvando(true);
    setErrore(null);
    try {
      const r = await salvaScheda();
      if (r) await scaricaFile(`/api/schede/${r.id}/pdf?download=1`);
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function usaModello(m: VoceModello) {
    setSceltaModello(false);
    setErrore(null);
    try {
      const s = await api<Scheda>(`/api/modelli/${m.id}/applica`, { method: "POST", json: dati });
      setBozza(s);
      setSalvata(null);
      setVistaMobile("scheda");
      setMessaggi((prev) => [...prev, { role: "assistant", content: `Ho caricato il modello «${m.nome}». Puoi modificarlo cliccando sui campi o chiedermi dei cambiamenti.` }]);
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function apriInvio() {
    setSalvando(true);
    setErrore(null);
    try {
      const r = await salvaScheda();
      if (r) setInvioAperto(r.id);
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function anteprimaPdf() {
    if (!bozza) return;
    try {
      await scaricaFile(
        "/api/pdf/anteprima",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scheda: bozza }) },
        true,
      );
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  const puoGenerare = mancanti.length === 0 && !bozza && !inAttesa;

  return (
    <div className="flex h-full flex-col">
      {/* Barra superiore */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:px-6">
        <h1 className="mr-auto text-xl font-bold text-slate-900">Nuova Scheda</h1>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <UserRound className="h-5 w-5" />
          <select
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500"
            value={clienteId}
            onChange={(e) => selezionaCliente(e.target.value)}
            disabled={inAttesa}
          >
            <option value="">➕ Nuovo cliente</option>
            {clienti.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cognome} {c.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="relative">
          <Bottone variante="secondario" icona={<History className="h-4 w-4" />} onClick={apriRecenti}>
            Recenti
          </Bottone>
          {recenti && (
            <div className="absolute right-0 top-full z-30 mt-2 w-[22rem] max-w-[90vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="font-bold">Conversazioni recenti</span>
                <button onClick={() => setRecenti(null)} aria-label="Chiudi" className="rounded p-1 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {recenti.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-500">Nessuna conversazione salvata.</div>}
                {recenti.map((r) => (
                  <div key={r.id} className={`group flex items-center gap-2 border-b border-slate-50 px-4 py-3 hover:bg-slate-50 ${r.id === convId ? "bg-brand-50" : ""}`}>
                    <button className="min-w-0 flex-1 text-left" onClick={() => riapri(r.id)}>
                      <div className="truncate font-semibold text-slate-900">{r.titolo}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(r.updatedAt).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        {r.inCorso ? " · in preparazione…" : r.salvata ? " · scheda salvata ✓" : r.haScheda ? " · bozza da salvare" : ""}
                      </div>
                    </button>
                    <button className="rounded p-1 text-slate-300 hover:text-red-600" onClick={() => eliminaRecente(r.id)} aria-label="Elimina conversazione">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <Bottone variante="secondario" icona={<RotateCcw className="h-4 w-4" />} onClick={reset} disabled={inAttesa}>
          Nuova conversazione
        </Bottone>
      </div>

      {/* Selettore vista su mobile */}
      {bozza && (
        <div className="flex border-b border-slate-200 bg-white lg:hidden">
          {(["chat", "scheda"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVistaMobile(v)}
              className={`flex flex-1 items-center justify-center gap-2 py-3 font-semibold ${vistaMobile === v ? "border-b-2 border-brand-600 text-brand-600" : "text-slate-500"}`}
            >
              {v === "chat" ? <MessageSquare className="h-4 w-4" /> : <ClipboardList className="h-4 w-4" />}
              {v === "chat" ? "Chat" : "Scheda"}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* CHAT */}
        <section
          className={`flex min-h-0 flex-col border-slate-200 ${bozza ? "w-full lg:w-[42%] lg:border-r" : "mx-auto w-full max-w-3xl"} ${
            bozza && vistaMobile !== "chat" ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-6 md:px-6">
            {messaggi.map((m, i) => (
              <Bolla key={i} msg={m} />
            ))}
            {inAttesa && (
              <div className="flex items-center gap-3 text-slate-500">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {attesaLunga ? "Sto preparando la scheda… può richiedere fino a un minuto." : "Sto pensando…"}
                </div>
              </div>
            )}
            <div ref={fineChat} />
          </div>

          <div className="space-y-3 border-t border-slate-200 bg-white p-4">
            {errore && (
              <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
                {errore}
                {errore.includes("Impostazioni") && (
                  <Link href="/impostazioni" className="ml-1 font-semibold underline">
                    Apri Impostazioni
                  </Link>
                )}
              </Avviso>
            )}

            {!bozza && !inAttesa && (
              <Bottone variante="secondario" className="w-full" icona={<LayoutTemplate className="h-4 w-4" />} onClick={() => setSceltaModello(true)}>
                Parti da un modello
              </Bottone>
            )}

            {puoGenerare && (
              <Bottone grande className="w-full text-lg" icona={<Sparkles className="h-5 w-5" />} onClick={() => invia("", "genera")}>
                Genera Scheda PDF
              </Bottone>
            )}

            {bozza && !inAttesa && (
              <div className="flex flex-wrap gap-2">
                {SUGGERIMENTI_MODIFICA.map((s) => (
                  <button
                    key={s}
                    onClick={() => setInput(s)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                invia(input);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    invia(input);
                  }
                }}
                rows={2}
                placeholder={bozza ? "Chiedi una modifica alla scheda…" : "Scrivi qui i dati del cliente…"}
                className="campo max-h-40 min-h-[56px] flex-1 resize-none"
                disabled={inAttesa}
              />
              <Bottone type="submit" grande disabled={!input.trim() || inAttesa} aria-label="Invia" className="h-[56px]">
                <Send className="h-5 w-5" />
              </Bottone>
            </form>
          </div>
        </section>

        {/* ANTEPRIMA SCHEDA */}
        {bozza && (
          <section className={`min-h-0 flex-1 flex-col bg-slate-100 ${vistaMobile === "scheda" ? "flex" : "hidden lg:flex"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3">
              <div className="mr-auto text-sm text-slate-500">Clicca su qualsiasi testo per modificarlo</div>
              <Bottone variante="secondario" icona={<LayoutTemplate className="h-4 w-4" />} onClick={() => setSalvaModello(true)}>
                Salva come modello
              </Bottone>
              <Bottone variante="secondario" icona={<Eye className="h-4 w-4" />} onClick={anteprimaPdf}>
                Anteprima PDF
              </Bottone>
              <Bottone variante="secondario" grande icona={<Share2 className="h-5 w-5" />} caricamento={salvando} onClick={apriInvio}>
                Invia al cliente
              </Bottone>
              <Bottone grande icona={<FileDown className="h-5 w-5" />} caricamento={salvando} onClick={salvaEScarica}>
                {salvata ? "Scarica PDF" : "Salva e Scarica PDF"}
              </Bottone>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
              {avviso && (
                <Avviso tipo="successo" onChiudi={() => setAvviso(null)}>
                  {avviso}
                </Avviso>
              )}
              {salvata && (
                <Avviso tipo="successo">
                  Scheda salvata nello storico del cliente.{" "}
                  <Link className="font-semibold underline" href={`/clienti/${salvata.clienteId}`}>
                    Vai alla scheda cliente
                  </Link>{" "}
                  ·{" "}
                  <button className="font-semibold underline" onClick={reset}>
                    Crea un&apos;altra scheda
                  </button>
                </Avviso>
              )}
              <SchedaEditor
                scheda={bozza}
                onChange={(s) => {
                  setBozza(s);
                  setSalvata(null);
                }}
                colore={colori.primario}
                coloreSecondario={colori.secondario}
              />
            </div>
          </section>
        )}
      </div>
      {invioAperto && <InviaScheda schedaId={invioAperto} onChiudi={() => setInvioAperto(null)} />}
      {sceltaModello && (
        <SceltaModello
          puoAdattare={mancanti.length === 0}
          onChiudi={() => setSceltaModello(false)}
          onUsa={usaModello}
          onAdatta={(m) => {
            setSceltaModello(false);
            invia("", "genera", m);
          }}
        />
      )}
      {bozza && salvaModello && (
        <SalvaModello
          scheda={bozza}
          onChiudi={(nome) => {
            setSalvaModello(false);
            if (nome) setAvviso(`Modello «${nome}» salvato. Lo trovi nel menu Modelli.`);
          }}
        />
      )}
    </div>
  );
}

function Bolla({ msg }: { msg: Msg }) {
  const utente = msg.role === "user";
  // Grassetto semplice con **testo**
  const parti = msg.content.split(/(\*\*[^*]+\*\*)/g);
  return (
    <div className={`flex items-end gap-3 ${utente ? "flex-row-reverse" : ""}`}>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${utente ? "bg-brand-600 text-white" : "bg-slate-900 text-white"}`}
      >
        {utente ? <UserRound className="h-5 w-5" /> : <Bot className="h-5 w-5" />}
      </div>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-sm ${
          utente ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-white text-slate-800"
        }`}
      >
        {parti.map((p, i) => (p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>))}
      </div>
    </div>
  );
}
