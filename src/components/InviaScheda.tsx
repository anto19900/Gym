"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Mail, MessageCircle, Send, FolderOpen, Check } from "lucide-react";
import { Bottone, Avviso } from "@/components/ui";
import { api, scaricaFile } from "@/lib/client-fetch";
import { desktop } from "@/lib/desktop";

type DatiInvio = {
  clienteId: string;
  nome: string;
  telefono: string;
  numeroWhatsApp: string;
  email: string;
  testo: string;
  oggetto: string;
  nomeFile: string;
  emailConfigurata: boolean;
};

/** Numero per WhatsApp (stessa regola del server): solo cifre, +39 ai cellulari italiani. */
function numeroWa(t: string) {
  let n = t.replace(/[^\d+]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  else if (n.startsWith("00")) n = n.slice(2);
  else if (/^3\d{8,9}$/.test(n)) n = `39${n}`;
  return n.replace(/\D/g, "");
}

/** Finestra "Invia al cliente": WhatsApp (messaggio pronto + PDF da allegare) ed email (PDF allegato automaticamente). */
export function InviaScheda({ schedaId, onChiudi }: { schedaId: string; onChiudi: () => void }) {
  const [d, setD] = useState<DatiInvio | null>(null);
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [testo, setTesto] = useState("");
  const [oggetto, setOggetto] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [esito, setEsito] = useState<string | null>(null);
  const [inviando, setInviando] = useState(false);
  const [percorsoPdf, setPercorsoPdf] = useState<string | null>(null);

  useEffect(() => {
    api<DatiInvio>(`/api/schede/${schedaId}/invio`)
      .then((r) => {
        setD(r);
        setTelefono(r.telefono);
        setEmail(r.email);
        setTesto(r.testo);
        setOggetto(r.oggetto);
      })
      .catch((e) => setErrore(e.message));
  }, [schedaId]);

  async function salvaContatto(dati: { telefono?: string; email?: string }) {
    if (!d) return;
    await api(`/api/clienti/${d.clienteId}`, { method: "PUT", json: dati }).catch(() => {});
  }

  async function whatsapp() {
    if (!d) return;
    setErrore(null);
    const numero = numeroWa(telefono);
    if (numero.length < 8) return setErrore("Scrivi il numero di cellulare del cliente.");
    try {
      // 1. Il PDF va salvato sul PC: WhatsApp non permette di allegarlo da un link
      const app = desktop();
      if (app) {
        const r = await app.salvaPdf(`/api/schede/${schedaId}/pdf?download=1`, d.nomeFile);
        setPercorsoPdf(r.percorso);
      } else {
        await scaricaFile(`/api/schede/${schedaId}/pdf?download=1`);
        setPercorsoPdf("download");
      }
      if (telefono !== d.telefono) await salvaContatto({ telefono });
      // 2. Apre la chat del cliente con il messaggio già scritto
      window.open(`https://wa.me/${numero}?text=${encodeURIComponent(testo)}`, "_blank");
      setEsito("whatsapp");
    } catch (e) {
      setErrore((e as Error).message);
    }
  }

  async function inviaEmail() {
    if (!d) return;
    setErrore(null);
    setInviando(true);
    try {
      const r = await api<{ messaggio: string }>(`/api/schede/${schedaId}/invia-email`, {
        method: "POST",
        json: { a: email, oggetto, testo, salvaNelCliente: true },
      });
      setEsito(r.messaggio);
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setInviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onChiudi}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Invia la scheda{d ? ` a ${d.nome}` : ""}</h2>
          <button onClick={onChiudi} className="rounded-lg p-1 hover:bg-slate-100" aria-label="Chiudi">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!d && !errore && <div className="py-8 text-center text-slate-400">Caricamento…</div>}
        {errore && (
          <div className="mb-4">
            <Avviso tipo="errore" onChiudi={() => setErrore(null)}>
              {errore}
              {errore.includes("Impostazioni") && (
                <Link href="/impostazioni" className="ml-1 font-semibold underline">
                  Apri Impostazioni
                </Link>
              )}
            </Avviso>
          </div>
        )}

        {d && (
          <div className="space-y-5">
            <label className="block">
              <span className="etichetta">Messaggio</span>
              <textarea className="campo" rows={3} value={testo} onChange={(e) => setTesto(e.target.value)} />
            </label>

            {/* WhatsApp */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-bold text-emerald-800">
                <MessageCircle className="h-5 w-5" /> WhatsApp
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className="campo flex-1" placeholder="Cellulare (es. 333 1234567)" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
                <Bottone grande className="bg-emerald-600 shadow-emerald-600/30 hover:bg-emerald-700" icona={<Send className="h-5 w-5" />} onClick={whatsapp}>
                  Apri WhatsApp
                </Bottone>
              </div>
              {esito === "whatsapp" ? (
                <div className="mt-3 rounded-xl bg-white p-3 text-sm text-slate-700">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <Check className="h-4 w-4" /> Chat aperta con il messaggio pronto.
                  </div>
                  <div className="mt-1">
                    Ora allega il PDF nella chat (📎 → Documento) oppure trascinalo dentro:
                    {percorsoPdf && percorsoPdf !== "download" ? (
                      <span className="mt-1 flex items-center gap-1 break-all font-mono text-xs text-slate-500">
                        <FolderOpen className="h-3.5 w-3.5 shrink-0" /> {percorsoPdf}
                      </span>
                    ) : (
                      <span> lo trovi nella cartella Download.</span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Si apre la chat del cliente con il messaggio già scritto e il PDF viene salvato sul PC, pronto da allegare.
                </p>
              )}
            </div>

            {/* Email */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-bold text-blue-800">
                <Mail className="h-5 w-5" /> Email <span className="text-xs font-normal text-blue-700">(il PDF viene allegato automaticamente)</span>
              </div>
              {d.emailConfigurata ? (
                <div className="space-y-2">
                  <input className="campo" type="email" placeholder="email del cliente" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <input className="campo" placeholder="Oggetto" value={oggetto} onChange={(e) => setOggetto(e.target.value)} />
                  <Bottone grande className="bg-blue-600 shadow-blue-600/30 hover:bg-blue-700" icona={<Send className="h-5 w-5" />} caricamento={inviando} disabled={!email.trim()} onClick={inviaEmail}>
                    Invia email
                  </Bottone>
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Per inviare email con il PDF allegato configura una volta la tua casella in{" "}
                  <Link href="/impostazioni?tab=invio" className="font-semibold text-blue-700 underline">
                    Impostazioni → Invio schede
                  </Link>
                  .
                </p>
              )}
              {esito && esito !== "whatsapp" && (
                <div className="mt-3">
                  <Avviso tipo="successo">{esito}</Avviso>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
