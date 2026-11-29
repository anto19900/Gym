"use client";

import { useEffect, useState } from "react";
import { CloudUpload, FolderOpen, Play, PowerOff, CheckCircle2, AlertTriangle } from "lucide-react";
import { Bottone, Avviso, Card } from "@/components/ui";
import { desktop, type StatoBackupCloud } from "@/lib/desktop";

/** Backup automatico in una cartella sincronizzata con il cloud (OneDrive, Google Drive, Dropbox…). */
export function TabBackup() {
  const app = desktop();
  const [stato, setStato] = useState<StatoBackupCloud | null>(null);
  const [lavoro, setLavoro] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    app?.backupCloud.stato().then(setStato).catch((e) => setErrore(e.message));
  }, [app]);

  async function esegui(f: () => Promise<StatoBackupCloud>) {
    setLavoro(true);
    setErrore(null);
    try {
      setStato(await f());
    } catch (e) {
      setErrore((e as Error).message);
    } finally {
      setLavoro(false);
    }
  }

  if (!app) {
    return (
      <Card>
        <p className="text-slate-600">Il backup su cloud è disponibile nel programma installato su Windows (Gym Schede). Nel browser usa il backup del tuo server.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CloudUpload className="h-5 w-5 text-brand-600" /> Backup automatico su cloud
        </h2>
        <p className="text-sm text-slate-600">
          Ogni giorno il programma copia i dati in una cartella di <b>OneDrive</b>, <b>Google Drive</b> o <b>Dropbox</b> sul PC: il programma del cloud la carica online da solo.
          Se il PC si rompe o viene rubato, installi Gym Schede su un altro PC e usi <i>File → Ripristina un backup</i> scegliendo l&apos;ultimo file da quella cartella.
          Vengono tenute le ultime 30 copie.
        </p>

        {stato?.cartella ? (
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="font-semibold">Cartella:</div>
            <div className="break-all font-mono text-slate-600">{stato.cartella}</div>
            {stato.ultimo && (
              <div className={`mt-2 flex items-center gap-1.5 font-medium ${stato.ok ? "text-emerald-700" : "text-red-700"}`}>
                {stato.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                Ultimo backup: {new Date(stato.ultimo).toLocaleString("it-IT")} — {stato.esito}
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Backup su cloud non attivo: i dati sono solo su questo PC (con le copie giornaliere locali).</p>
        )}

        {stato && stato.suggerimenti.length > 0 && !stato.cartella && (
          <div className="text-sm text-slate-600">
            Cartelle cloud trovate su questo PC: <b>{stato.suggerimenti.map((s) => s.nome).join(", ")}</b> — sceglile con il pulsante qui sotto.
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Bottone grande icona={<FolderOpen className="h-5 w-5" />} caricamento={lavoro} onClick={() => esegui(app.backupCloud.scegliCartella)}>
            {stato?.cartella ? "Cambia cartella" : "Scegli la cartella del cloud"}
          </Bottone>
          {stato?.cartella && (
            <>
              <Bottone grande variante="secondario" icona={<Play className="h-5 w-5" />} caricamento={lavoro} onClick={() => esegui(app.backupCloud.eseguiOra)}>
                Fai un backup adesso
              </Bottone>
              <Bottone variante="fantasma" icona={<PowerOff className="h-4 w-4" />} onClick={() => confirm("Disattivare il backup su cloud?") && esegui(app.backupCloud.disattiva)}>
                Disattiva
              </Bottone>
            </>
          )}
        </div>
        {errore && <Avviso tipo="errore">{errore}</Avviso>}
      </Card>
    </div>
  );
}
