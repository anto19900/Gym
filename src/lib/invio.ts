import nodemailer from "nodemailer";
import { ErroreUtente } from "./anthropic";
import { getImpostazioni } from "./impostazioni";

type Dati = { nome: string; cognome: string; titolo: string; palestra: string };

/** Sostituisce {nome} {cognome} {titolo} {palestra} nei testi predefiniti. */
export function compila(modello: string, d: Dati): string {
  return modello.replace(/\{(nome|cognome|titolo|palestra)\}/g, (_, k: keyof Dati) => d[k] ?? "");
}

/** Numero per WhatsApp: solo cifre, prefisso 39 aggiunto ai cellulari italiani senza prefisso. */
export function numeroWhatsApp(telefono: string): string {
  let n = telefono.replace(/[^\d+]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  else if (n.startsWith("00")) n = n.slice(2);
  else if (/^3\d{8,9}$/.test(n)) n = `39${n}`;
  return n.replace(/\D/g, "");
}

export async function smtpConfigurato() {
  const i = await getImpostazioni();
  return Boolean(i.smtpHost && i.smtpUtente && i.smtpPassword);
}

/** Invia un'email con eventuale allegato PDF usando il server SMTP delle impostazioni. */
export async function inviaEmail(opts: { a: string; oggetto: string; testo: string; allegato?: { nome: string; contenuto: Buffer } }) {
  const i = await getImpostazioni();
  if (!i.smtpHost || !i.smtpUtente || !i.smtpPassword) {
    throw new ErroreUtente("L'invio email non è configurato. Vai su Impostazioni → Invio schede e inserisci i dati della tua casella di posta.");
  }
  const trasporto = nodemailer.createTransport({
    host: i.smtpHost,
    port: i.smtpPorta,
    secure: i.smtpSicuro,
    auth: { user: i.smtpUtente, pass: i.smtpPassword },
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 60_000,
  });
  const mittente = i.smtpMittente.trim() || i.smtpUtente;
  try {
    await trasporto.sendMail({
      from: mittente.includes("<") || !i.nomePalestra ? mittente : `"${i.nomePalestra.replace(/"/g, "")}" <${mittente}>`,
      to: opts.a,
      subject: opts.oggetto,
      text: opts.testo,
      attachments: opts.allegato ? [{ filename: opts.allegato.nome, content: opts.allegato.contenuto, contentType: "application/pdf" }] : [],
    });
  } catch (e) {
    const err = e as { code?: string; responseCode?: number; message?: string };
    if (err.code === "EAUTH" || err.responseCode === 535)
      throw new ErroreUtente("Utente o password email non corretti. Con Gmail serve una «password per le app» (non la password normale).", 401);
    if (err.code === "ECONNECTION" || err.code === "ETIMEDOUT" || err.code === "ESOCKET" || err.code === "EDNS")
      throw new ErroreUtente("Impossibile collegarsi al server email. Controlla server, porta e connessione a Internet.", 503);
    if (err.code === "EENVELOPE") throw new ErroreUtente("Indirizzo email del destinatario non valido.", 400);
    throw new ErroreUtente(`Invio email non riuscito: ${err.message ?? "errore sconosciuto"}`, 502);
  }
}
