"use client";

import { useState } from "react";
import { Save, PlugZap, Upload, Trash2, ExternalLink, Cloud, Server, Search, Check } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { api } from "@/lib/client-fetch";

export type Imp = {
  modello: string;
  filosofia: string;
  regoleProblematiche: string;
  tonoVoce: string;
  nomePalestra: string;
  sottotitolo: string;
  colorePrimario: string;
  coloreSecondario: string;
  piePagina: string;
  noteRiscaldamento: string;
  logo: string;
  eserciziPerPagina: number;
  mostraDatiFisici: boolean;
  apiKeyMascherata: string;
  apiKeyOrigine: "impostazioni" | "env" | "assente";
  modelliSuggeriti: { id: string; etichetta: string }[];
  provider: "anthropic" | "locale";
  localUrl: string;
  localModello: string;
  localUrlEffettivo: string;
  localModelloEffettivo: string;
  localApiKeyMascherata: string;
  serverLocali: { nome: string; url: string }[];
  colonneCarichi: number;
  qrVideo: boolean;
  soloLibreria: boolean;
  testoMessaggio: string;
  oggettoEmail: string;
  smtpHost: string;
  smtpPorta: number;
  smtpSicuro: boolean;
  smtpUtente: string;
  smtpMittente: string;
  smtpPasswordImpostata: boolean;
  testoPromemoria: string;
  titolareTrattamento: string;
  testoPrivacy: string;
};

function useSalvataggio(onSalvato: () => void) {
  const [salvando, setSalvando] = useState(false);
  const [esito, setEsito] = useState<{ tipo: "errore" | "successo"; testo: string } | null>(null);
  async function salva(dati: Partial<Imp> & { apiKey?: string; localApiKey?: string; smtpPassword?: string }, messaggio = "Impostazioni salvate.") {
    setSalvando(true);
    setEsito(null);
    try {
      await api("/api/impostazioni", { method: "PUT", json: dati });
      setEsito({ tipo: "successo", testo: messaggio });
      onSalvato();
      return true;
    } catch (e) {
      setEsito({ tipo: "errore", testo: (e as Error).message });
      return false;
    } finally {
      setSalvando(false);
    }
  }
  return { salvando, esito, setEsito, salva };
}

/* ---------------------------- Collegamento AI ---------------------------- */

export function TabApi({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const { salvando, esito, salva } = useSalvataggio(onSalvato);
  const OPZIONI = [
    { id: "anthropic" as const, titolo: "Claude (Anthropic)", testo: "Nel cloud. Massima qualità, serve una chiave API a pagamento.", icona: Cloud },
    { id: "locale" as const, titolo: "AI locale", testo: "Sul tuo computer: Ollama, LM Studio, llama.cpp… Gratis e privato.", icona: Server },
  ];
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg font-bold">Quale intelligenza artificiale vuoi usare?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {OPZIONI.map(({ id, titolo, testo, icona: Icona }) => {
            const attivo = imp.provider === id;
            return (
              <button
                key={id}
                disabled={salvando}
                onClick={() => !attivo && salva({ provider: id }, `Ora l'app usa: ${titolo}.`)}
                className={`relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
                  attivo ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <Icona className={`mt-0.5 h-7 w-7 shrink-0 ${attivo ? "text-brand-600" : "text-slate-400"}`} />
                <div>
                  <div className="font-bold">{titolo}</div>
                  <div className="text-sm text-slate-500">{testo}</div>
                </div>
                {attivo && <Check className="absolute right-3 top-3 h-5 w-5 text-brand-600" />}
              </button>
            );
          })}
        </div>
        {esito && (
          <div className="mt-4">
            <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>
          </div>
        )}
      </Card>
      {imp.provider === "locale" ? <SezioneLocale imp={imp} onSalvato={onSalvato} /> : <SezioneClaude imp={imp} onSalvato={onSalvato} />}
    </div>
  );
}

function BottoneTest() {
  const [testando, setTestando] = useState(false);
  const [esito, setEsito] = useState<{ tipo: "errore" | "successo"; testo: string } | null>(null);
  async function testa() {
    setTestando(true);
    setEsito(null);
    try {
      const r = await api<{ messaggio: string }>("/api/impostazioni/test", { method: "POST" });
      setEsito({ tipo: "successo", testo: r.messaggio });
    } catch (e) {
      setEsito({ tipo: "errore", testo: (e as Error).message });
    } finally {
      setTestando(false);
    }
  }
  return (
    <div className="space-y-3 border-t border-slate-100 pt-5">
      <Bottone grande variante="secondario" icona={<PlugZap className="h-5 w-5" />} caricamento={testando} onClick={testa}>
        {testando ? "Prova in corso…" : "Prova il collegamento"}
      </Bottone>
      {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}
    </div>
  );
}

function SezioneLocale({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const [url, setUrl] = useState(imp.localUrl);
  const [modello, setModello] = useState(imp.localModello);
  const [chiave, setChiave] = useState("");
  const [modelli, setModelli] = useState<string[] | null>(null);
  const [cercando, setCercando] = useState(false);
  const { salvando, esito, setEsito, salva } = useSalvataggio(onSalvato);

  async function cercaModelli() {
    setCercando(true);
    setEsito(null);
    try {
      const r = await api<{ modelli: string[]; url: string }>("/api/impostazioni/modelli-locali", { method: "POST", json: { url, apiKey: chiave } });
      setModelli(r.modelli);
      if (r.modelli.length === 0) setEsito({ tipo: "errore", testo: `Server raggiunto (${r.url}) ma non ci sono modelli installati. Con Ollama: ollama pull qwen2.5:14b` });
      else if (!modello && r.modelli.length) setModello(r.modelli[0]);
    } catch (e) {
      setModelli(null);
      setEsito({ tipo: "errore", testo: (e as Error).message });
    } finally {
      setCercando(false);
    }
  }

  const modificato = url !== imp.localUrl || modello !== imp.localModello || chiave.trim() !== "";

  return (
    <Card className="space-y-6">
      <div>
        <h2 className="text-lg font-bold">Indirizzo del server AI locale</h2>
        <p className="mt-1 text-sm text-slate-500">
          Funziona con qualsiasi programma che offre un&apos;API «compatibile OpenAI». Scegli il tuo programma per compilare l&apos;indirizzo:
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {imp.serverLocali.map((s) => (
            <button
              key={s.nome}
              onClick={() => setUrl(s.url)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${url === s.url ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 hover:bg-slate-50"}`}
            >
              {s.nome}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input className="campo flex-1 font-mono" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://localhost:11434/v1" />
          <Bottone grande variante="secondario" icona={<Search className="h-5 w-5" />} caricamento={cercando} onClick={cercaModelli}>
            Cerca modelli
          </Bottone>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold">Modello</h2>
        <p className="mt-1 text-sm text-slate-500">
          Consigliati per le schede: <b>Qwen 2.5/3 (14B o più)</b>, <b>Mistral Small</b>, <b>Llama 3.1 8B+</b>, <b>Gemma 3 12B+</b>. Per leggere le foto delle schede serve un modello con visione (es. qwen2.5vl, gemma3).
        </p>
        {modelli && modelli.length > 0 ? (
          <select className="campo mt-3 font-mono" value={modello} onChange={(e) => setModello(e.target.value)}>
            {!modelli.includes(modello) && modello && <option value={modello}>{modello}</option>}
            {modelli.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        ) : (
          <input className="campo mt-3 font-mono" value={modello} onChange={(e) => setModello(e.target.value)} placeholder="es. qwen2.5:14b — oppure premi «Cerca modelli»" />
        )}
      </div>

      <div>
        <h2 className="text-lg font-bold">Chiave API locale <span className="text-sm font-normal text-slate-400">(facoltativa)</span></h2>
        <p className="mt-1 text-sm text-slate-500">
          Serve solo se il tuo server la richiede (es. vLLM con --api-key). {imp.localApiKeyMascherata && <>Attuale: <code>{imp.localApiKeyMascherata}</code></>}
        </p>
        <input type="password" className="campo mt-3 font-mono" value={chiave} onChange={(e) => setChiave(e.target.value)} autoComplete="off" placeholder="lascia vuoto se non serve" />
      </div>

      <div className="flex flex-wrap gap-2">
        <Bottone
          grande
          icona={<Save className="h-5 w-5" />}
          caricamento={salvando}
          disabled={!modificato || !url.trim()}
          onClick={async () => {
            const ok = await salva({ localUrl: url, localModello: modello, ...(chiave.trim() ? { localApiKey: chiave } : {}) }, "Impostazioni dell'AI locale salvate.");
            if (ok) setChiave("");
          }}
        >
          Salva
        </Bottone>
        {imp.localApiKeyMascherata && (
          <Bottone variante="fantasma" onClick={() => salva({ localApiKey: "" }, "Chiave locale rimossa.")}>
            Rimuovi chiave locale
          </Bottone>
        )}
      </div>
      {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        In uso ora: <code className="font-semibold">{imp.localModelloEffettivo || "(nessun modello)"}</code> su <code>{imp.localUrlEffettivo}</code>.
        <br />
        Nota: le AI locali sono più lente e meno precise di Claude; la generazione di una scheda può richiedere qualche minuto.
        <br />
        Con <b>Ollama</b> aumenta la memoria di contesto (di base è troppo piccola per le istruzioni della palestra): avvialo con{" "}
        <code className="rounded bg-white px-1">OLLAMA_CONTEXT_LENGTH=16384 ollama serve</code>. In LM Studio imposta «Context Length» ad almeno 16384.
      </div>

      <BottoneTest />
    </Card>
  );
}

function SezioneClaude({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const [chiave, setChiave] = useState("");
  const [modello, setModello] = useState(imp.modello);
  const [testando, setTestando] = useState(false);
  const { salvando, esito, setEsito, salva } = useSalvataggio(onSalvato);

  async function testa() {
    setTestando(true);
    setEsito(null);
    try {
      const r = await api<{ messaggio: string }>("/api/impostazioni/test", { method: "POST" });
      setEsito({ tipo: "successo", testo: r.messaggio });
    } catch (e) {
      setEsito({ tipo: "errore", testo: (e as Error).message });
    } finally {
      setTestando(false);
    }
  }

  return (
    <Card className="space-y-6">
      <div>
        <h2 className="text-lg font-bold">Chiave API di Anthropic</h2>
        <p className="mt-1 text-sm text-slate-500">
          Serve per collegare l&apos;app all&apos;intelligenza artificiale Claude. La trovi su{" "}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-brand-600 underline">
            console.anthropic.com <ExternalLink className="h-3 w-3" />
          </a>
          .
        </p>
        <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
          Stato:{" "}
          {imp.apiKeyOrigine === "assente" ? (
            <b className="text-red-600">nessuna chiave configurata</b>
          ) : (
            <>
              <b className="text-emerald-700">chiave presente</b> <code className="ml-1 text-slate-500">{imp.apiKeyMascherata}</code>
              {imp.apiKeyOrigine === "env" && <span className="text-slate-500"> (dal file .env)</span>}
            </>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            className="campo flex-1 font-mono"
            placeholder="sk-ant-…"
            value={chiave}
            onChange={(e) => setChiave(e.target.value)}
            autoComplete="off"
          />
          <Bottone
            grande
            icona={<Save className="h-5 w-5" />}
            caricamento={salvando}
            disabled={!chiave.trim()}
            onClick={async () => (await salva({ apiKey: chiave }, "Chiave salvata.")) && setChiave("")}
          >
            Salva chiave
          </Bottone>
        </div>
        {imp.apiKeyOrigine === "impostazioni" && (
          <button className="mt-2 text-sm text-slate-500 underline hover:text-red-600" onClick={() => confirm("Rimuovere la chiave salvata?") && salva({ apiKey: "" }, "Chiave rimossa.")}>
            Rimuovi chiave salvata
          </button>
        )}
      </div>

      <div>
        <h2 className="text-lg font-bold">Modello AI</h2>
        <p className="mt-1 text-sm text-slate-500">Puoi scegliere uno dei modelli suggeriti o scrivere un altro identificativo di modello Claude.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input className="campo flex-1 font-mono" list="modelli" value={modello} onChange={(e) => setModello(e.target.value)} />
          <datalist id="modelli">
            {imp.modelliSuggeriti.map((m) => (
              <option key={m.id} value={m.id}>
                {m.etichetta}
              </option>
            ))}
          </datalist>
          <Bottone grande variante="secondario" icona={<Save className="h-5 w-5" />} caricamento={salvando} disabled={modello === imp.modello || !modello.trim()} onClick={() => salva({ modello })}>
            Salva modello
          </Bottone>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          {imp.modelliSuggeriti.map((m) => (
            <li key={m.id}>
              <button className="font-mono text-brand-600 hover:underline" onClick={() => setModello(m.id)}>
                {m.id}
              </button>{" "}
              — {m.etichetta.split("—")[1]?.trim()}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <Bottone grande variante="secondario" icona={<PlugZap className="h-5 w-5" />} caricamento={testando} onClick={testa}>
          Prova il collegamento
        </Bottone>
      </div>
      {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}
    </Card>
  );
}

/* ------------------------------ Metodologia ------------------------------ */

export function TabMetodologia({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const [f, setF] = useState({ filosofia: imp.filosofia, regoleProblematiche: imp.regoleProblematiche, tonoVoce: imp.tonoVoce });
  const { salvando, esito, salva } = useSalvataggio(onSalvato);

  const area = (k: keyof typeof f, titolo: string, aiuto: string, righe: number) => (
    <label className="block">
      <span className="text-lg font-bold">{titolo}</span>
      <span className="mb-2 mt-0.5 block text-sm text-slate-500">{aiuto}</span>
      <textarea className="campo font-[inherit] leading-relaxed" rows={righe} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <Card className="space-y-6">
      <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Scrivi come parleresti a un nuovo istruttore della tua palestra. L&apos;AI seguirà queste regole in ogni scheda.
      </p>
      {area(
        "filosofia",
        "Filosofia di allenamento",
        "Volume, schemi di serie e ripetizioni, tempi di recupero standard, uso di superserie/stripping, durata dei cicli, split preferiti per livello e obiettivo.",
        10,
      )}
      {area(
        "regoleProblematiche",
        "Regole per problematiche fisiche",
        "Cosa evitare e cosa preferire per infortuni comuni. Es. «In caso di lombalgia evitare stacchi da terra e squat con bilanciere libero».",
        9,
      )}
      {area("tonoVoce", "Tono delle note tecniche", "Come devono essere scritte le note sugli esercizi: lunghezza, stile, abbreviazioni.", 3)}
      <div className="flex items-center gap-3">
        <Bottone grande icona={<Save className="h-5 w-5" />} caricamento={salvando} onClick={() => salva(f)}>
          Salva metodologia
        </Bottone>
      </div>
      {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}
    </Card>
  );
}

/* ------------------------------- Layout PDF ------------------------------ */

export function TabLayout({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const [f, setF] = useState({
    nomePalestra: imp.nomePalestra,
    sottotitolo: imp.sottotitolo,
    colorePrimario: imp.colorePrimario,
    coloreSecondario: imp.coloreSecondario,
    piePagina: imp.piePagina,
    noteRiscaldamento: imp.noteRiscaldamento,
    logo: imp.logo,
    eserciziPerPagina: imp.eserciziPerPagina,
    mostraDatiFisici: imp.mostraDatiFisici,
    colonneCarichi: imp.colonneCarichi,
  });
  const { salvando, esito, setEsito, salva } = useSalvataggio(onSalvato);

  function caricaLogo(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setEsito({ tipo: "errore", testo: "Il logo deve essere un'immagine PNG o JPG." });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setEsito({ tipo: "errore", testo: "Il logo è troppo grande (massimo 2 MB)." });
      return;
    }
    const r = new FileReader();
    r.onload = () => setF((p) => ({ ...p, logo: String(r.result) }));
    r.readAsDataURL(file);
  }

  const testo = (k: "nomePalestra" | "sottotitolo", etichetta: string) => (
    <label>
      <span className="etichetta">{etichetta}</span>
      <input className="campo" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="space-y-5">
        <div>
          <span className="etichetta">Logo della palestra</span>
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
              {f.logo ? <img src={f.logo} alt="Logo" className="h-full w-full object-contain" /> : <span className="text-xs text-slate-400">Nessun logo</span>}
            </div>
            <div className="flex flex-col gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">
                <Upload className="h-4 w-4" /> Carica logo (PNG/JPG)
                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => caricaLogo(e.target.files?.[0])} />
              </label>
              {f.logo && (
                <button className="inline-flex items-center gap-1 text-sm text-red-600 hover:underline" onClick={() => setF({ ...f, logo: "" })}>
                  <Trash2 className="h-4 w-4" /> Rimuovi
                </button>
              )}
            </div>
          </div>
        </div>
        {testo("nomePalestra", "Nome della palestra (intestazione)")}
        {testo("sottotitolo", "Sottotitolo (indirizzo, slogan…)")}
        <div className="grid grid-cols-2 gap-4">
          {(["colorePrimario", "coloreSecondario"] as const).map((k) => (
            <label key={k}>
              <span className="etichetta">{k === "colorePrimario" ? "Colore principale" : "Colore secondario"}</span>
              <div className="flex items-center gap-2">
                <input type="color" className="h-12 w-16 cursor-pointer rounded-lg border border-slate-300" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                <input className="campo font-mono" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
              </div>
            </label>
          ))}
        </div>
        <label className="block">
          <span className="etichetta">Note su riscaldamento ed esecuzione (stampate in fondo alla scheda)</span>
          <textarea className="campo" rows={3} value={f.noteRiscaldamento} onChange={(e) => setF({ ...f, noteRiscaldamento: e.target.value })} />
        </label>
        <label className="block">
          <span className="etichetta">Piè di pagina (contatti, avvertenze)</span>
          <textarea className="campo" rows={2} value={f.piePagina} onChange={(e) => setF({ ...f, piePagina: e.target.value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="etichetta">Massimo esercizi per pagina</span>
            <input
              type="number"
              min={3}
              max={30}
              className="campo"
              value={f.eserciziPerPagina}
              onChange={(e) => setF({ ...f, eserciziPerPagina: Number(e.target.value) || 10 })}
            />
          </label>
          <label>
            <span className="etichetta">Colonne per annotare i carichi</span>
            <select className="campo" value={f.colonneCarichi} onChange={(e) => setF({ ...f, colonneCarichi: Number(e.target.value) })}>
              <option value={-1}>Automatico (una per settimana, max 6)</option>
              <option value={0}>Nessuna</option>
              {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} colonne
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 pt-7">
            <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={f.mostraDatiFisici} onChange={(e) => setF({ ...f, mostraDatiFisici: e.target.checked })} />
            <span className="font-medium">Stampa età, altezza e peso</span>
          </label>
        </div>
        <Bottone grande icona={<Save className="h-5 w-5" />} caricamento={salvando} onClick={() => salva(f, "Layout salvato. Le prossime schede useranno questo aspetto.")}>
          Salva layout
        </Bottone>
        {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}
      </Card>

      {/* Mini anteprima */}
      <div className="lg:sticky lg:top-6 lg:h-fit">
        <div className="mb-2 text-sm font-semibold text-slate-500">Anteprima intestazione</div>
        <div className="aspect-[210/297] overflow-hidden rounded-lg border border-slate-200 bg-white p-4 text-[8px] shadow-md">
          <div className="flex items-center gap-2 border-b-[3px] pb-2" style={{ borderColor: f.colorePrimario }}>
            {f.logo && <img src={f.logo} alt="" className="h-8 w-8 object-contain" />}
            <div>
              <div className="text-[11px] font-bold uppercase" style={{ color: f.coloreSecondario }}>
                {f.nomePalestra || "Nome palestra"}
              </div>
              <div className="text-slate-500">{f.sottotitolo}</div>
              <div className="text-[9px] font-bold" style={{ color: f.colorePrimario }}>
                Titolo scheda
              </div>
            </div>
          </div>
          <div className="mt-2 h-6 rounded bg-slate-100" />
          {[0, 1].map((g) => (
            <div key={g} className="mt-2">
              <div className="rounded-t px-1 py-0.5 font-bold text-white" style={{ background: f.coloreSecondario }}>
                Giorno {g + 1}
              </div>
              <div className="h-1.5" style={{ background: f.colorePrimario }} />
              {[0, 1, 2, 3].map((r) => (
                <div key={r} className="h-2.5 border-b border-slate-100" />
              ))}
            </div>
          ))}
          <div className="mt-3 border-t border-slate-200 pt-1 text-[6px] text-slate-400">{f.piePagina}</div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Invio schede ----------------------------- */

const PRESET_EMAIL = [
  { nome: "Gmail", host: "smtp.gmail.com", porta: 465, sicuro: true },
  { nome: "Outlook / Hotmail", host: "smtp-mail.outlook.com", porta: 587, sicuro: false },
  { nome: "Libero", host: "smtp.libero.it", porta: 465, sicuro: true },
  { nome: "Aruba", host: "smtps.aruba.it", porta: 465, sicuro: true },
  { nome: "Yahoo", host: "smtp.mail.yahoo.com", porta: 465, sicuro: true },
];

export function TabInvio({ imp, onSalvato }: { imp: Imp; onSalvato: () => void }) {
  const [f, setF] = useState({
    testoMessaggio: imp.testoMessaggio,
    oggettoEmail: imp.oggettoEmail,
    smtpHost: imp.smtpHost,
    smtpPorta: imp.smtpPorta,
    smtpSicuro: imp.smtpSicuro,
    smtpUtente: imp.smtpUtente,
    smtpMittente: imp.smtpMittente,
    testoPromemoria: imp.testoPromemoria,
  });
  const [password, setPassword] = useState("");
  const [destProva, setDestProva] = useState("");
  const [provando, setProvando] = useState(false);
  const { salvando, esito, setEsito, salva } = useSalvataggio(onSalvato);

  async function prova() {
    setProvando(true);
    setEsito(null);
    try {
      const r = await api<{ messaggio: string }>("/api/impostazioni/test-email", { method: "POST", json: { a: destProva } });
      setEsito({ tipo: "successo", testo: r.messaggio });
    } catch (e) {
      setEsito({ tipo: "errore", testo: (e as Error).message });
    } finally {
      setProvando(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Messaggio per il cliente</h2>
        <p className="text-sm text-slate-500">
          Usato per WhatsApp e email. Puoi usare: <code>{"{nome}"}</code> <code>{"{cognome}"}</code> <code>{"{titolo}"}</code> <code>{"{palestra}"}</code>
        </p>
        <textarea className="campo" rows={3} value={f.testoMessaggio} onChange={(e) => setF({ ...f, testoMessaggio: e.target.value })} />
        <label className="block">
          <span className="etichetta">Oggetto dell&apos;email</span>
          <input className="campo" value={f.oggettoEmail} onChange={(e) => setF({ ...f, oggettoEmail: e.target.value })} />
        </label>
        <label className="block">
          <span className="etichetta">Promemoria scadenza abbonamento (WhatsApp)</span>
          <span className="mb-1 block text-xs text-slate-500">
            Puoi usare <code>{"{nome}"}</code> <code>{"{abbonamento}"}</code> <code>{"{scadenza}"}</code> <code>{"{palestra}"}</code>
          </span>
          <textarea className="campo" rows={3} value={f.testoPromemoria} onChange={(e) => setF({ ...f, testoPromemoria: e.target.value })} />
        </label>
        <Bottone icona={<Save className="h-4 w-4" />} caricamento={salvando} onClick={() => salva({ testoMessaggio: f.testoMessaggio, oggettoEmail: f.oggettoEmail, testoPromemoria: f.testoPromemoria }, "Testi salvati.")}>
          Salva testi
        </Bottone>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Casella email per l&apos;invio</h2>
        <p className="text-sm text-slate-500">
          Serve per spedire le schede con il PDF allegato. Scegli il tuo servizio per compilare server e porta. Con <b>Gmail</b> serve una{" "}
          <a className="font-medium text-brand-600 underline" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
            password per le app
          </a>{" "}
          (non la password normale).
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESET_EMAIL.map((p) => (
            <button
              key={p.nome}
              onClick={() => setF({ ...f, smtpHost: p.host, smtpPorta: p.porta, smtpSicuro: p.sicuro })}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${f.smtpHost === p.host ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 hover:bg-slate-50"}`}
            >
              {p.nome}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_120px_auto]">
          <label>
            <span className="etichetta">Server SMTP</span>
            <input className="campo font-mono" value={f.smtpHost} onChange={(e) => setF({ ...f, smtpHost: e.target.value })} placeholder="smtp.gmail.com" />
          </label>
          <label>
            <span className="etichetta">Porta</span>
            <input className="campo font-mono" type="number" value={f.smtpPorta} onChange={(e) => setF({ ...f, smtpPorta: Number(e.target.value) || 587 })} />
          </label>
          <label className="flex items-center gap-2 pt-7">
            <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={f.smtpSicuro} onChange={(e) => setF({ ...f, smtpSicuro: e.target.checked })} />
            <span className="text-sm font-medium">SSL</span>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="etichetta">Indirizzo email (utente)</span>
            <input className="campo" value={f.smtpUtente} onChange={(e) => setF({ ...f, smtpUtente: e.target.value })} placeholder="palestra@gmail.com" autoComplete="off" />
          </label>
          <label>
            <span className="etichetta">Password {imp.smtpPasswordImpostata && <span className="font-normal text-emerald-700">(impostata)</span>}</span>
            <input
              className="campo"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={imp.smtpPasswordImpostata ? "lascia vuoto per non cambiarla" : ""}
              autoComplete="new-password"
            />
          </label>
        </div>
        <label className="block">
          <span className="etichetta">Mittente mostrato (facoltativo)</span>
          <input className="campo" value={f.smtpMittente} onChange={(e) => setF({ ...f, smtpMittente: e.target.value })} placeholder="uguale all'indirizzo email" />
        </label>
        <Bottone
          grande
          icona={<Save className="h-5 w-5" />}
          caricamento={salvando}
          onClick={async () => (await salva({ ...f, ...(password ? { smtpPassword: password } : {}) }, "Impostazioni di invio salvate.")) && setPassword("")}
        >
          Salva
        </Bottone>
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
          <input className="campo flex-1" type="email" placeholder="Invia un'email di prova a…" value={destProva} onChange={(e) => setDestProva(e.target.value)} />
          <Bottone grande variante="secondario" icona={<PlugZap className="h-5 w-5" />} caricamento={provando} disabled={!destProva.trim()} onClick={prova}>
            Prova invio
          </Bottone>
        </div>
        {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}
      </Card>
    </div>
  );
}

/* -------------------------------- Privacy -------------------------------- */

export function TabPrivacy({ imp, onSalvato, predefinita }: { imp: Imp; onSalvato: () => void; predefinita: string }) {
  const [titolare, setTitolare] = useState(imp.titolareTrattamento);
  const [testo, setTesto] = useState(imp.testoPrivacy || predefinita);
  const { salvando, esito, salva } = useSalvataggio(onSalvato);
  return (
    <Card className="space-y-5">
      <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Il programma conserva <b>dati sulla salute</b> (infortuni, note mediche, misure): per legge (GDPR, art. 9) serve il consenso scritto del cliente. Nella pagina
        di ogni cliente trovi «Modulo da firmare», «Esporta tutti i dati» e «Cancella tutto». Fai verificare il testo dell&apos;informativa al tuo consulente.
      </p>
      <label className="block">
        <span className="etichetta">Titolare del trattamento (ragione sociale, indirizzo, P. IVA)</span>
        <input className="campo" value={titolare} onChange={(e) => setTitolare(e.target.value)} placeholder="es. Iron Fit Gym SSD a r.l., Via Roma 12, Milano – P.IVA 01234567890" />
      </label>
      <label className="block">
        <span className="etichetta">Testo dell&apos;informativa stampata nel modulo</span>
        <span className="mb-1 block text-xs text-slate-500">
          Puoi usare <code>{"{titolare}"}</code> <code>{"{palestra}"}</code> <code>{"{cliente}"}</code>. Lascia un paragrafo vuoto tra i paragrafi.
        </span>
        <textarea className="campo text-sm leading-relaxed" rows={14} value={testo} onChange={(e) => setTesto(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Bottone grande icona={<Save className="h-5 w-5" />} caricamento={salvando} onClick={() => salva({ titolareTrattamento: titolare, testoPrivacy: testo === predefinita ? "" : testo })}>
          Salva
        </Bottone>
        <Bottone variante="fantasma" onClick={() => setTesto(predefinita)}>
          Ripristina testo predefinito
        </Bottone>
      </div>
      {esito && <Avviso tipo={esito.tipo}>{esito.testo}</Avviso>}
    </Card>
  );
}
