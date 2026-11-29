"use client";

import { useState } from "react";
import { ShieldCheck, ShieldAlert, Printer, Download, Trash2 } from "lucide-react";
import { Bottone, Card } from "@/components/ui";
import { api, scaricaFile } from "@/lib/client-fetch";

/** Consenso privacy (dati sanitari), modulo da firmare, esportazione e cancellazione completa. */
export function Privacy({
  cliente,
  onCambio,
  onErrore,
  onEliminato,
}: {
  cliente: { id: string; nome: string; cognome: string; consensoPrivacy: boolean; consensoData: string | null };
  onCambio: () => void;
  onErrore: (m: string) => void;
  onEliminato: () => void;
}) {
  const [salvando, setSalvando] = useState(false);

  async function cambiaConsenso(v: boolean) {
    if (!v && !confirm("Registrare la revoca del consenso?")) return;
    setSalvando(true);
    await api(`/api/clienti/${cliente.id}`, { method: "PUT", json: { consensoPrivacy: v } }).catch((e) => onErrore(e.message));
    setSalvando(false);
    onCambio();
  }

  async function eliminaTutto() {
    const conferma = prompt(
      `Cancellazione COMPLETA e definitiva di ${cliente.nome} ${cliente.cognome}: anagrafica, schede, misure, abbonamenti e conversazioni.\n\nScrivi ELIMINA per confermare.`,
    );
    if (conferma?.trim().toUpperCase() !== "ELIMINA") return;
    try {
      await api(`/api/clienti/${cliente.id}`, { method: "DELETE" });
      onEliminato();
    } catch (e) {
      onErrore((e as Error).message);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        {cliente.consensoPrivacy ? <ShieldCheck className="h-5 w-5 text-emerald-600" /> : <ShieldAlert className="h-5 w-5 text-amber-600" />} Privacy
      </h2>
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-600" checked={cliente.consensoPrivacy} disabled={salvando} onChange={(e) => cambiaConsenso(e.target.checked)} />
        <span>
          <span className="font-semibold">Consenso firmato al trattamento dei dati (anche sanitari)</span>
          <span className="block text-sm text-slate-500">
            {cliente.consensoPrivacy && cliente.consensoData
              ? `Registrato il ${new Date(cliente.consensoData).toLocaleDateString("it-IT")}`
              : "Stampa il modulo, fallo firmare e poi spunta questa casella."}
          </span>
        </span>
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <Bottone variante="secondario" icona={<Printer className="h-4 w-4" />} onClick={() => scaricaFile(`/api/clienti/${cliente.id}/privacy-pdf`, undefined, true).catch((e) => onErrore(e.message))}>
          Modulo da firmare
        </Bottone>
        <Bottone variante="secondario" icona={<Download className="h-4 w-4" />} onClick={() => scaricaFile(`/api/clienti/${cliente.id}/esporta`).catch((e) => onErrore(e.message))}>
          Esporta tutti i dati
        </Bottone>
        <Bottone variante="pericolo" icona={<Trash2 className="h-4 w-4" />} onClick={eliminaTutto}>
          Cancella tutto
        </Bottone>
      </div>
    </Card>
  );
}
