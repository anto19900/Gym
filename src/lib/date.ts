export const GIORNO_MS = 24 * 60 * 60 * 1000;

/** Fine prevista di una scheda: data di creazione + durata in settimane. */
export function fineScheda(createdAt: Date, durataSettimane: number) {
  return new Date(createdAt.getTime() + Math.max(1, durataSettimane) * 7 * GIORNO_MS);
}

/** Giorni interi da oggi a `data` (negativo = già passata). */
export function giorniDa(data: Date, oggi = new Date()) {
  const a = Date.UTC(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  const b = Date.UTC(data.getFullYear(), data.getMonth(), data.getDate());
  return Math.round((b - a) / GIORNO_MS);
}

export const dataIt = (d: Date | string) => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
