import { NextResponse, type NextRequest } from "next/server";

/**
 * Protezione CSRF: le richieste che modificano dati devono arrivare dalle pagine del programma.
 * Senza questo controllo un sito web aperto nel browser del PC potrebbe inviare richieste
 * al programma (che risponde sempre su 127.0.0.1) e modificare impostazioni o dati.
 */
export function proxy(req: NextRequest) {
  const metodo = req.method.toUpperCase();
  if (metodo === "GET" || metodo === "HEAD" || metodo === "OPTIONS") return NextResponse.next();

  // I browser moderni indicano da dove arriva la richiesta
  const sito = req.headers.get("sec-fetch-site");
  if (sito && sito !== "same-origin" && sito !== "none") return rifiuta();

  const origine = req.headers.get("origin");
  if (origine && origine !== "null") {
    try {
      if (new URL(origine).host !== req.headers.get("host")) return rifiuta();
    } catch {
      return rifiuta();
    }
  } else if (origine === "null") {
    return rifiuta();
  }
  return NextResponse.next();
}

function rifiuta() {
  return NextResponse.json({ errore: "Richiesta non consentita: proviene da un'altra pagina web." }, { status: 403 });
}

export const config = { matcher: "/api/:path*" };
