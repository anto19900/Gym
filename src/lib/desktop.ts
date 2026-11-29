/** Funzioni disponibili solo nella versione desktop (Electron), esposte da desktop/preload.cjs. */
export type GymDesktop = {
  salvaPdf(url: string, nomeFile: string): Promise<{ percorso: string }>;
  versione(): Promise<string>;
  controllaAggiornamenti(): Promise<{ messaggio: string }>;
};

export function desktop(): GymDesktop | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { gymDesktop?: GymDesktop }).gymDesktop ?? null;
}
