"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, UserX, FileClock, CreditCard, ShieldAlert, RefreshCw, MessageCircle, Sparkles, Users, ClipboardList, BadgeCheck, Check } from "lucide-react";
import { Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";

type Base = { clienteId: string; nome: string; cognome: string; telefono: string };
type Scadenza = Base & { schedaId: string; titolo: string; fine: string; giorni: number };
type Abb = Base & { abbonamentoId: string; tipo: string; scadenza: string; giorni: number; pagato: boolean; importo: number | null };
type Dash = {
  totali: { clienti: number; schedeMese: number; abbonamentiAttivi: number; senzaConsenso: number };
  schedeInScadenza: Scadenza[];
  senzaScheda: (Base & { dal: string })[];
  bozze: { id: string; titolo: string; updatedAt: string }[];
  abbonamentiScaduti: Abb[];
  abbonamentiInScadenza: Abb[];
  nonPagati: Abb[];
};

const quando = (giorni: number) =>
  giorni < 0 ? `scaduta da ${-giorni} ${-giorni === 1 ? "giorno" : "giorni"}` : giorni === 0 ? "scade oggi" : `tra ${giorni} ${giorni === 1 ? "giorno" : "giorni"}`;

export default function HomePage() {
  const [d, setD] = useState<Dash | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const carica = () => api<Dash>("/api/dashboard").then(setD).catch((e) => setErrore(e.message));
  useEffect(() => {
    carica();
  }, []);

  async function promemoria(a: Abb) {
    try {
      const r = await api<{ link: string | null }>(`/api/abbonamenti/${a.abbonamentoId}/promemoria`);
      if (!r.link) return setErrore(`Manca il numero di telefono di ${a.nome} ${a.cognome}: aggiungilo nella sua scheda.`);
      window.open(r.link, "_blank");
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function segnaPagato(a: Abb) {
    await api(`/api/abbonamenti/${a.abbonamentoId}`, { method: "PATCH", json: { pagato: true } }).catch((e) => setErrore(e.message));
    carica();
  }

  const oggi = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">Buongiorno! 👋</h1>
          <p className="mt-1 capitalize text-slate-500">{oggi}</p>
        </div>
        <Link href="/nuova-scheda" className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 font-semibold text-white shadow-sm shadow-brand-600/30 hover:bg-brand-700">
          <Sparkles className="h-5 w-5" /> Nuova scheda
        </Link>
      </div>

      {errore && (
        <div className="mb-4">
          <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
            {errore}
          </Avviso>
        </div>
      )}
      {!d && !errore && <div className="py-12 text-center text-slate-400">Caricamento…</div>}

      {d && (
        <>
          {/* Numeri principali */}
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Numero icona={Users} valore={d.totali.clienti} etichetta="clienti" href="/clienti" />
            <Numero icona={ClipboardList} valore={d.totali.schedeMese} etichetta="schede questo mese" />
            <Numero icona={BadgeCheck} valore={d.totali.abbonamentiAttivi} etichetta="abbonamenti attivi" />
            <Numero icona={ShieldAlert} valore={d.totali.senzaConsenso} etichetta="senza consenso privacy" avviso={d.totali.senzaConsenso > 0} href="/clienti?filtro=privacy" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Sezione icona={CalendarClock} titolo="Schede da rinnovare" vuoto="Nessuna scheda in scadenza nei prossimi 7 giorni." n={d.schedeInScadenza.length}>
              {d.schedeInScadenza.map((s) => (
                <Riga key={s.schedaId} titolo={`${s.nome} ${s.cognome}`} dettaglio={`«${s.titolo}» · ${quando(s.giorni)}`} urgente={s.giorni < 0} href={`/clienti/${s.clienteId}`}>
                  <Link href={`/nuova-scheda?cliente=${s.clienteId}&rinnova=${s.schedaId}`} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                    <RefreshCw className="h-4 w-4" /> Rinnova
                  </Link>
                </Riga>
              ))}
            </Sezione>

            <Sezione icona={CreditCard} titolo="Abbonamenti" vuoto="Nessun abbonamento scaduto o in scadenza." n={d.abbonamentiScaduti.length + d.abbonamentiInScadenza.length}>
              {[...d.abbonamentiScaduti, ...d.abbonamentiInScadenza].map((a) => (
                <Riga
                  key={a.abbonamentoId}
                  titolo={`${a.nome} ${a.cognome}`}
                  dettaglio={`${a.tipo} · ${a.giorni < 0 ? `scaduto da ${-a.giorni} gg` : a.giorni === 0 ? "scade oggi" : `scade tra ${a.giorni} gg`}${a.pagato ? "" : " · non pagato"}`}
                  urgente={a.giorni < 0}
                  href={`/clienti/${a.clienteId}`}
                >
                  <button onClick={() => promemoria(a)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                    <MessageCircle className="h-4 w-4" /> Promemoria
                  </button>
                </Riga>
              ))}
            </Sezione>

            <Sezione icona={FileClock} titolo="Bozze da completare" vuoto="Nessuna scheda lasciata a metà." n={d.bozze.length}>
              {d.bozze.map((b) => (
                <Riga key={b.id} titolo={b.titolo} dettaglio={`modificata il ${new Date(b.updatedAt).toLocaleDateString("it-IT")}`} href={`/nuova-scheda?conv=${b.id}`}>
                  <Link href={`/nuova-scheda?conv=${b.id}`} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
                    Riprendi
                  </Link>
                </Riga>
              ))}
            </Sezione>

            <Sezione icona={UserX} titolo="Clienti senza scheda" vuoto="Tutti i clienti hanno una scheda." n={d.senzaScheda.length}>
              {d.senzaScheda.map((c) => (
                <Riga key={c.clienteId} titolo={`${c.nome} ${c.cognome}`} dettaglio={`iscritto il ${new Date(c.dal).toLocaleDateString("it-IT")}`} href={`/clienti/${c.clienteId}`}>
                  <Link href={`/nuova-scheda?cliente=${c.clienteId}`} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
                    Crea scheda
                  </Link>
                </Riga>
              ))}
            </Sezione>

            {d.nonPagati.length > 0 && (
              <Sezione icona={CreditCard} titolo="Pagamenti in sospeso" vuoto="" n={d.nonPagati.length}>
                {d.nonPagati.map((a) => (
                  <Riga key={a.abbonamentoId} titolo={`${a.nome} ${a.cognome}`} dettaglio={`${a.tipo}${a.importo ? ` · ${a.importo.toFixed(2)} €` : ""}`} href={`/clienti/${a.clienteId}`}>
                    <button onClick={() => segnaPagato(a)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
                      <Check className="h-4 w-4" /> Pagato
                    </button>
                  </Riga>
                ))}
              </Sezione>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Numero({ icona: Icona, valore, etichetta, href, avviso }: { icona: typeof Users; valore: number; etichetta: string; href?: string; avviso?: boolean }) {
  const corpo = (
    <div className={`rounded-2xl border bg-white p-4 shadow-sm ${avviso ? "border-amber-300" : "border-slate-200"} ${href ? "transition hover:border-brand-500" : ""}`}>
      <Icona className={`h-5 w-5 ${avviso ? "text-amber-600" : "text-slate-400"}`} />
      <div className="mt-2 text-3xl font-bold text-slate-900">{valore}</div>
      <div className="text-sm text-slate-500">{etichetta}</div>
    </div>
  );
  return href ? <Link href={href}>{corpo}</Link> : corpo;
}

function Sezione({ icona: Icona, titolo, vuoto, n, children }: { icona: typeof Users; titolo: string; vuoto: string; n: number; children: React.ReactNode }) {
  return (
    <Card className="p-0">
      <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
        <Icona className="h-5 w-5 text-brand-600" />
        <h2 className="font-bold text-slate-900">{titolo}</h2>
        {n > 0 && <span className="ml-auto rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-semibold text-brand-700">{n}</span>}
      </div>
      <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">{n === 0 ? <div className="px-5 py-6 text-sm text-slate-500">{vuoto}</div> : children}</div>
    </Card>
  );
}

function Riga({ titolo, dettaglio, href, urgente, children }: { titolo: string; dettaglio: string; href: string; urgente?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-5 py-3">
      <Link href={href} className="min-w-0 flex-1">
        <div className="truncate font-semibold text-slate-900 hover:underline">{titolo}</div>
        <div className={`truncate text-sm ${urgente ? "font-medium text-red-600" : "text-slate-500"}`}>{dettaglio}</div>
      </Link>
      {children}
    </div>
  );
}
