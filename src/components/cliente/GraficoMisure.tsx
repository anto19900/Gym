"use client";

import { useMemo, useState } from "react";

export type PuntoMisura = { data: string; valore: number };

/**
 * Grafico a linea di UNA sola misura (mai due scale insieme): linea 2px, punti 8px,
 * griglia leggera, tooltip al passaggio del mouse. La tabella accanto è la vista accessibile.
 */
export function GraficoMisure({ punti, unita, colore = "#e11d48" }: { punti: PuntoMisura[]; unita: string; colore?: string }) {
  const [attivo, setAttivo] = useState<number | null>(null);
  const L = 600;
  const H = 220;
  const m = { s: 44, d: 16, a: 16, b: 30 };

  const geo = useMemo(() => {
    const t = punti.map((p) => new Date(p.data).getTime());
    const v = punti.map((p) => p.valore);
    const tMin = Math.min(...t);
    const tMax = Math.max(...t);
    let vMin = Math.min(...v);
    let vMax = Math.max(...v);
    const margine = Math.max((vMax - vMin) * 0.15, Math.abs(vMax) * 0.02, 0.5);
    vMin -= margine;
    vMax += margine;
    const x = (ti: number) => (tMax === tMin ? (m.s + L - m.d) / 2 : m.s + ((ti - tMin) / (tMax - tMin)) * (L - m.s - m.d));
    const y = (vi: number) => m.a + (1 - (vi - vMin) / (vMax - vMin)) * (H - m.a - m.b);
    const tacche = Array.from({ length: 4 }, (_, i) => vMin + ((vMax - vMin) * i) / 3);
    return { xs: t.map(x), ys: v.map(y), y, tacche };
  }, [punti]);

  if (punti.length === 0) return null;
  const decimali = (n: number) => (Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(1));
  const dataBreve = (d: string) => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  const percorso = geo.xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)},${geo.ys[i].toFixed(1)}`).join(" ");
  const etichetteX = punti.length <= 6 ? punti.map((_, i) => i) : [0, Math.floor((punti.length - 1) / 2), punti.length - 1];

  function muovi(e: React.MouseEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * L;
    let migliore = 0;
    geo.xs.forEach((x, i) => {
      if (Math.abs(x - px) < Math.abs(geo.xs[migliore] - px)) migliore = i;
    });
    setAttivo(migliore);
  }

  const a = attivo != null ? { x: geo.xs[attivo], y: geo.ys[attivo], p: punti[attivo] } : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${L} ${H}`} className="h-auto w-full" onMouseMove={muovi} onMouseLeave={() => setAttivo(null)} role="img" aria-label={`Andamento in ${unita}`}>
        {geo.tacche.map((t, i) => (
          <g key={i}>
            <line x1={m.s} x2={L - m.d} y1={geo.y(t)} y2={geo.y(t)} stroke="#e2e8f0" strokeWidth={1} />
            <text x={m.s - 8} y={geo.y(t) + 4} textAnchor="end" fontSize={11} fill="#64748b">
              {decimali(t)}
            </text>
          </g>
        ))}
        {etichetteX.map((i) => (
          <text key={i} x={geo.xs[i]} y={H - 8} textAnchor="middle" fontSize={11} fill="#64748b">
            {dataBreve(punti[i].data)}
          </text>
        ))}
        {a && <line x1={a.x} x2={a.x} y1={m.a} y2={H - m.b} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />}
        <path d={percorso} fill="none" stroke={colore} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {geo.xs.map((x, i) => (
          <circle key={i} cx={x} cy={geo.ys[i]} r={attivo === i ? 6 : 4} fill={colore} stroke="#ffffff" strokeWidth={2} />
        ))}
      </svg>
      {a && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
          style={{ left: `${(a.x / L) * 100}%`, top: `${(a.y / H) * 100}%`, marginTop: -10 }}
        >
          <div className="font-semibold">
            {decimali(a.p.valore)} {unita}
          </div>
          <div className="text-slate-300">{new Date(a.p.data).toLocaleDateString("it-IT")}</div>
        </div>
      )}
    </div>
  );
}
