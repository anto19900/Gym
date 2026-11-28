"use client";

import { Loader2, AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variante = "primario" | "secondario" | "pericolo" | "fantasma";

const VARIANTI: Record<Variante, string> = {
  primario: "bg-brand-600 text-white hover:bg-brand-700 shadow-sm shadow-brand-600/30",
  secondario: "bg-white text-slate-800 border border-slate-300 hover:bg-slate-50",
  pericolo: "bg-white text-red-600 border border-red-200 hover:bg-red-50",
  fantasma: "text-slate-600 hover:bg-slate-100",
};

export function Bottone({
  variante = "primario",
  grande,
  caricamento,
  icona,
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  grande?: boolean;
  caricamento?: boolean;
  icona?: ReactNode;
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || caricamento}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        grande ? "px-6 py-3.5 text-base" : "px-4 py-2.5 text-sm"
      } ${VARIANTI[variante]} ${className}`}
    >
      {caricamento ? <Loader2 className="h-5 w-5 animate-spin" /> : icona}
      {children}
    </button>
  );
}

export function Avviso({ tipo, children, onChiudi }: { tipo: "errore" | "successo"; children: ReactNode; onChiudi?: () => void }) {
  const errore = tipo === "errore";
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        errore ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      {errore ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />}
      <div className="flex-1">{children}</div>
      {onChiudi && (
        <button onClick={onChiudi} className="opacity-60 hover:opacity-100" aria-label="Chiudi">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm ${className}`}>{children}</div>;
}

export function Intestazione({ titolo, sottotitolo, azioni }: { titolo: string; sottotitolo?: string; azioni?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{titolo}</h1>
        {sottotitolo && <p className="mt-1 text-slate-500">{sottotitolo}</p>}
      </div>
      {azioni}
    </div>
  );
}
