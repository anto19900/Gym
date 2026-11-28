/** Helper lato browser: chiama le API e lancia un Error con il messaggio italiano del server. */
export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...resto } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...resto,
      headers: json !== undefined ? { "Content-Type": "application/json", ...(resto.headers ?? {}) } : resto.headers,
      body: json !== undefined ? JSON.stringify(json) : resto.body,
    });
  } catch {
    throw new Error("Impossibile contattare il server. Controlla che l'applicazione sia avviata e la connessione attiva.");
  }
  if (!res.ok) {
    let msg = `Errore ${res.status}`;
    try {
      const j = await res.json();
      if (j?.errore) msg = j.errore;
    } catch {}
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

/** Scarica un file binario (PDF) da una risposta. */
export async function scaricaFile(url: string, init?: RequestInit, aprire = false) {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = "Impossibile generare il PDF.";
    try {
      const j = await res.json();
      if (j?.errore) msg = j.errore;
    } catch {}
    throw new Error(msg);
  }
  const blob = await res.blob();
  const nome = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "scheda.pdf";
  const href = URL.createObjectURL(blob);
  if (aprire) {
    window.open(href, "_blank");
  } else {
    const a = document.createElement("a");
    a.href = href;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}
