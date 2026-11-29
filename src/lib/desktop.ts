/** Funzioni disponibili solo nella versione desktop (Electron), esposte da desktop/preload.cjs. */
export type GymDesktop = {
  salvaPdf(url: string, nomeFile: string): Promise<{ percorso: string }>;
  versione(): Promise<string>;
  controllaAggiornamenti(): Promise<{ messaggio: string }>;
  backupCloud: {
    stato(): Promise<StatoBackupCloud>;
    scegliCartella(): Promise<StatoBackupCloud>;
    eseguiOra(): Promise<StatoBackupCloud>;
    disattiva(): Promise<StatoBackupCloud>;
  };
};

export type StatoBackupCloud = {
  cartella: string | null;
  ultimo: string | null;
  esito: string | null;
  ok: boolean | null;
  suggerimenti: { nome: string; percorso: string }[];
};

export function desktop(): GymDesktop | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { gymDesktop?: GymDesktop }).gymDesktop ?? null;
}
