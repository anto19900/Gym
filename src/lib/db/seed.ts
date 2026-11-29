/**
 * Dati iniziali: configurazione realistica, attrezzi, 1 scheda esempio e 2 clienti con storico.
 * Usati da `npm run setup` e al primo avvio della versione desktop.
 */
import type { PrismaClient } from "@prisma/client";
import { ESERCIZI_BASE } from "./esercizi-base";

const ATTREZZI: [string, string][] = [
  // Pesi liberi
  ["Manubri (2-40 kg)", "Pesi liberi"],
  ["Bilanciere olimpico", "Pesi liberi"],
  ["Bilanciere EZ", "Pesi liberi"],
  ["Dischi", "Pesi liberi"],
  ["Kettlebell (8-32 kg)", "Pesi liberi"],
  // Panche e rack
  ["Panca piana", "Panche e rack"],
  ["Panca inclinata regolabile", "Panche e rack"],
  ["Panca declinata", "Panche e rack"],
  ["Panca Scott", "Panche e rack"],
  ["Rack / Gabbia per squat", "Panche e rack"],
  ["Multipower (Smith machine)", "Panche e rack"],
  ["Sbarra per trazioni", "Panche e rack"],
  ["Parallele per dip", "Panche e rack"],
  // Macchinari
  ["Leg press 45°", "Macchinari"],
  ["Leg extension", "Macchinari"],
  ["Leg curl sdraiato", "Macchinari"],
  ["Leg curl seduto", "Macchinari"],
  ["Adductor / Abductor machine", "Macchinari"],
  ["Calf machine in piedi", "Macchinari"],
  ["Hip thrust machine", "Macchinari"],
  ["Hack squat", "Macchinari"],
  ["Chest press", "Macchinari"],
  ["Pectoral machine (Butterfly)", "Macchinari"],
  ["Shoulder press machine", "Macchinari"],
  ["Lat machine", "Macchinari"],
  ["Pulley basso (Rematore ai cavi)", "Macchinari"],
  ["Low row machine", "Macchinari"],
  ["Hyperextension (panca lombari)", "Macchinari"],
  // Cavi
  ["Croce ai cavi (doppio cavo regolabile)", "Cavi"],
  ["Corda per cavi", "Cavi"],
  ["Maniglie singole per cavi", "Cavi"],
  // Cardio
  ["Tapis roulant", "Cardio"],
  ["Cyclette", "Cardio"],
  ["Ellittica", "Cardio"],
  ["Vogatore", "Cardio"],
  // Accessori
  ["Elastici / Mini band", "Accessori"],
  ["Fitball", "Accessori"],
  ["Tappetini", "Accessori"],
  ["Step", "Accessori"],
  ["TRX / Suspension trainer", "Accessori"],
];

const ESEMPIO_KB = `SCHEDA IPERTROFIA - 3 GIORNI - 6 SETTIMANE
Cliente: Luca B. | Obiettivo: Massa muscolare

GIORNO A - PETTO / SPALLE / TRICIPITI
Panca piana bilanciere | 4 | 10-8-6-6 | 2' | Scendi controllato al petto, piramidale
Spinte manubri panca inclinata 30° | 3 | 10 | 90" | Gomiti a 45°
Croci ai cavi alti | 3 | 12 | 60" | Stretch in apertura, chiudi strizzando
Lento avanti manubri seduto | 4 | 10 | 90" |
Alzate laterali manubri | 3 | 12+12 | 60" | Stripping: ultima serie scala il peso e continua
Push down corda | 3 | 12 | 60" | SS con
French press EZ | 3 | 10 | 60" | ...superserie col precedente

GIORNO B - DORSO / BICIPITI
Trazioni presa prona | 4 | MAX | 2' | Se non riesci: lat machine avanti
Rematore bilanciere | 4 | 10 | 90" | Busto a 45°, schiena neutra
Lat machine presa stretta | 3 | 12 | 60" |
Pulley basso triangolo | 3 | 12 | 60" | Fermo 1" al petto
Pull over cavo alto | 3 | 15 | 60" |
Curl bilanciere EZ | 3 | 10 | 60" |
Curl manubri a martello | 3 | 12 | 60" | Alternato

GIORNO C - GAMBE / ADDOME
Squat bilanciere | 4 | 10-8-8-6 | 2'30" | Profondità parallelo
Leg press 45° | 4 | 12 | 90" | Piedi larghezza spalle
Affondi manubri camminati | 3 | 10+10 | 90" |
Leg curl sdraiato | 4 | 12 | 60" | 3" in eccentrica
Leg extension | 3 | 15 | 60" | Fermo 1" in contrazione
Calf in piedi | 4 | 15 | 45" |
Crunch al cavo | 3 | 15 | 45" |
Plank | 3 | 45" | 30" |

NOTE: Riscaldamento 10' cyclette + 2 serie di avvicinamento sul primo esercizio. Aumentare il carico quando si chiudono tutte le serie al massimo delle ripetizioni. Settimana 6 di scarico (-30% volume).`;

function scheda(obj: unknown) {
  return JSON.stringify(obj);
}

/** Inserisce i dati iniziali se il database è vuoto (idempotente). */
export async function popolaDatiIniziali(prisma: PrismaClient) {
  // Impostazioni
  await prisma.impostazioni.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      modello: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      nomePalestra: "Iron Fit Gym",
      sottotitolo: "Personal Training & Fitness — Via Roma 12, Milano",
      colorePrimario: "#E11D48",
      coloreSecondario: "#111827",
      piePagina: "Iron Fit Gym · Tel. 02 1234567 · info@ironfitgym.it · Per dubbi sull'esecuzione chiedi sempre all'istruttore in sala.",
      noteRiscaldamento:
        "Prima di ogni allenamento: 8-10 minuti di cardio leggero (cyclette o tapis roulant) e mobilità articolare. Sul primo esercizio fai sempre 2 serie di avvicinamento con carichi leggeri. Bevi spesso e rispetta i recuperi indicati.",
      filosofia: `- Schede da 4-6 settimane, poi rinnovo. L'ultima settimana del ciclo è di scarico se il cliente è principiante.
- Principianti (meno di 6 mesi): full body o split 2-3 giorni, macchinari e manubri, 3 serie da 12-15, recuperi 60-90".
- Intermedi/avanzati: split per gruppi muscolari, multiarticolari pesanti a inizio seduta (piramidale 10-8-6), poi complementari.
- Ipertrofia: 8-12 ripetizioni, recuperi 60-90", tecniche di intensità (superserie, stripping) solo sull'ultimo esercizio del gruppo.
- Dimagrimento: circuiti e superserie, recuperi brevi (30-45"), 15-20' di cardio a fine seduta.
- Ricomposizione: base forza sui fondamentali + volume moderato, 10' cardio finale.
- Addome 2-3 volte a settimana a fine seduta.`,
      regoleProblematiche: `- Lombalgia / ernia: niente stacchi da terra, niente squat con bilanciere libero, niente rematore con bilanciere. Preferire leg press, multipower, macchinari con schienale, hyperextension solo se senza dolore. Addome con plank e dead bug, niente crunch con carico.
- Ginocchio (condropatia, menisco, LCA operato): evitare leg extension pesante e affondi profondi; preferire leg press con ROM controllato, ponte glutei, hip thrust, leg curl.
- Spalla (impingement, cuffia): niente lento dietro, niente lat machine dietro, niente dip. Spinte con manubri presa neutra, alzate laterali sotto i 90°, aggiungere extrarotazioni ai cavi.
- Ipertensione: evitare apnea e carichi massimali, ripetizioni 12-15.
- Gravidanza o patologie importanti: consigliare sempre il via libera del medico nelle note.`,
      tonoVoce:
        "Note tecniche brevissime, imperative, in seconda persona (es. \"Scendi lento\", \"Schiena neutra\"). Usa le abbreviazioni del titolare: SS = superserie, rec. = recupero, ' = minuti, \" = secondi.",
      eserciziPerPagina: 16,
      mostraDatiFisici: true,
    },
  });

  if ((await prisma.attrezzo.count()) === 0) {
    await prisma.attrezzo.createMany({ data: ATTREZZI.map(([nome, categoria]) => ({ nome, categoria })) });
  }

  // Libreria esercizi (anche per chi aggiorna da una versione precedente)
  if ((await prisma.esercizio.count()) === 0) {
    await prisma.esercizio.createMany({
      data: ESERCIZI_BASE.map(([nome, gruppo, attrezzo, esecuzione]) => ({ nome, gruppo, attrezzo, esecuzione })),
    });
  }

  if ((await prisma.schedaEsempio.count()) === 0) {
    await prisma.schedaEsempio.create({ data: { titolo: "Ipertrofia 3 giorni (esempio titolare)", contenuto: ESEMPIO_KB } });
  }

  if ((await prisma.cliente.count()) === 0) {
    const mario = await prisma.cliente.create({
      data: {
        nome: "Mario",
        cognome: "Rossi",
        eta: 42,
        sesso: "M",
        altezza: 175,
        peso: 85,
        obiettivo: "Dimagrimento",
        giorniSettimana: 3,
        problematiche: "Lombalgia cronica (ernia L5-S1)",
        note: "Lavora in ufficio, sedentario. Preferisce allenarsi la sera.",
        telefono: "333 1234567",
      },
    });
    const giulia = await prisma.cliente.create({
      data: {
        nome: "Giulia",
        cognome: "Bianchi",
        eta: 29,
        sesso: "F",
        altezza: 165,
        peso: 58,
        obiettivo: "Tonificazione e glutei",
        giorniSettimana: 4,
        problematiche: "",
        note: "Si allena da 2 anni, buona tecnica.",
        telefono: "347 7654321",
      },
    });

    const due = new Date();
    due.setDate(due.getDate() - 35);

    await prisma.scheda.create({
      data: {
        clienteId: mario.id,
        titolo: "Dimagrimento - Fase 1",
        obiettivo: "Dimagrimento",
        durataSettimane: 5,
        createdAt: due,
        noteInterne: "Buona aderenza. Ha perso 2 kg. Mal di schiena sotto controllo.",
        contenuto: scheda({
          datiCliente: { nome: "Mario", cognome: "Rossi", eta: 42, altezza: 175, peso: 87, obiettivo: "Dimagrimento", giorniSettimana: 3, problematiche: "Lombalgia cronica (ernia L5-S1)" },
          titoloScheda: "Dimagrimento - Fase 1",
          durataSettimane: 5,
          noteGenerali: "Circuiti con recuperi brevi. Niente carichi assiali sulla colonna per la lombalgia. 15' di cardio a fine seduta (ellittica o cyclette).",
          giorniAllenamento: [
            {
              nomeGiorno: "Giorno A",
              focusMuscolare: "Full body - Spinta",
              esercizi: [
                { nome: "Leg press 45°", serie: "3", ripetizioni: "15", recupero: "60\"", noteTecniche: "Schiena ben appoggiata" },
                { nome: "Chest press", serie: "3", ripetizioni: "12", recupero: "45\"", noteTecniche: "SS con il successivo" },
                { nome: "Shoulder press machine", serie: "3", ripetizioni: "12", recupero: "60\"", noteTecniche: "" },
                { nome: "Leg extension", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Push down corda", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Plank", serie: "3", ripetizioni: "30\"", recupero: "30\"", noteTecniche: "Addome contratto, bacino neutro" },
              ],
            },
            {
              nomeGiorno: "Giorno B",
              focusMuscolare: "Full body - Tirata",
              esercizi: [
                { nome: "Lat machine avanti", serie: "3", ripetizioni: "12", recupero: "60\"", noteTecniche: "" },
                { nome: "Pulley basso triangolo", serie: "3", ripetizioni: "12", recupero: "60\"", noteTecniche: "Busto fermo" },
                { nome: "Leg curl seduto", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Hip thrust machine", serie: "3", ripetizioni: "15", recupero: "60\"", noteTecniche: "" },
                { nome: "Curl manubri alternato", serie: "3", ripetizioni: "12", recupero: "45\"", noteTecniche: "" },
                { nome: "Dead bug", serie: "3", ripetizioni: "10+10", recupero: "30\"", noteTecniche: "Lombare a terra" },
              ],
            },
            {
              nomeGiorno: "Giorno C",
              focusMuscolare: "Circuito metabolico",
              esercizi: [
                { nome: "Step up sullo step", serie: "4", ripetizioni: "12+12", recupero: "0\"", noteTecniche: "Circuito: 4 giri, 2' rec. tra i giri" },
                { nome: "Pectoral machine", serie: "4", ripetizioni: "15", recupero: "0\"", noteTecniche: "" },
                { nome: "Low row machine", serie: "4", ripetizioni: "15", recupero: "0\"", noteTecniche: "" },
                { nome: "Adductor machine", serie: "4", ripetizioni: "15", recupero: "0\"", noteTecniche: "" },
                { nome: "Vogatore", serie: "4", ripetizioni: "1'", recupero: "2'", noteTecniche: "Ritmo sostenuto" },
              ],
            },
          ],
        }),
      },
    });

    const uno = new Date();
    uno.setDate(uno.getDate() - 20);
    await prisma.scheda.create({
      data: {
        clienteId: giulia.id,
        titolo: "Tonificazione - Focus glutei",
        obiettivo: "Tonificazione e glutei",
        durataSettimane: 6,
        createdAt: uno,
        noteInterne: "Chiede più lavoro sui glutei nel prossimo ciclo.",
        contenuto: scheda({
          datiCliente: { nome: "Giulia", cognome: "Bianchi", eta: 29, altezza: 165, peso: 58, obiettivo: "Tonificazione e glutei", giorniSettimana: 4, problematiche: "" },
          titoloScheda: "Tonificazione - Focus glutei",
          durataSettimane: 6,
          noteGenerali: "Split inferiore/superiore. Carichi progressivi sui multiarticolari delle gambe. 10' di cardio a fine seduta.",
          giorniAllenamento: [
            {
              nomeGiorno: "Giorno 1",
              focusMuscolare: "Glutei - Femorali",
              esercizi: [
                { nome: "Hip thrust bilanciere", serie: "4", ripetizioni: "12-10-8-8", recupero: "90\"", noteTecniche: "Fermo 1\" in alto" },
                { nome: "Stacco rumeno manubri", serie: "4", ripetizioni: "10", recupero: "90\"", noteTecniche: "Schiena neutra" },
                { nome: "Affondi bulgari", serie: "3", ripetizioni: "10+10", recupero: "60\"", noteTecniche: "" },
                { nome: "Leg curl sdraiato", serie: "3", ripetizioni: "12", recupero: "60\"", noteTecniche: "" },
                { nome: "Abductor machine", serie: "3", ripetizioni: "20", recupero: "45\"", noteTecniche: "Busto in avanti" },
              ],
            },
            {
              nomeGiorno: "Giorno 2",
              focusMuscolare: "Dorso - Spalle - Braccia",
              esercizi: [
                { nome: "Lat machine avanti", serie: "4", ripetizioni: "10", recupero: "75\"", noteTecniche: "" },
                { nome: "Rematore manubrio", serie: "3", ripetizioni: "12", recupero: "60\"", noteTecniche: "" },
                { nome: "Lento avanti manubri", serie: "3", ripetizioni: "10", recupero: "60\"", noteTecniche: "" },
                { nome: "Alzate laterali", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Push down corda", serie: "3", ripetizioni: "12", recupero: "45\"", noteTecniche: "SS con il successivo" },
                { nome: "Curl manubri", serie: "3", ripetizioni: "12", recupero: "45\"", noteTecniche: "" },
              ],
            },
            {
              nomeGiorno: "Giorno 3",
              focusMuscolare: "Quadricipiti - Glutei",
              esercizi: [
                { nome: "Squat bilanciere", serie: "4", ripetizioni: "10-8-8-6", recupero: "2'", noteTecniche: "" },
                { nome: "Leg press 45° piedi alti", serie: "4", ripetizioni: "12", recupero: "90\"", noteTecniche: "" },
                { nome: "Affondi camminati", serie: "3", ripetizioni: "12+12", recupero: "60\"", noteTecniche: "" },
                { nome: "Leg extension", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Calf in piedi", serie: "4", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
              ],
            },
            {
              nomeGiorno: "Giorno 4",
              focusMuscolare: "Petto - Addome - Cardio",
              esercizi: [
                { nome: "Spinte manubri panca inclinata", serie: "3", ripetizioni: "12", recupero: "60\"", noteTecniche: "" },
                { nome: "Croci ai cavi", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Crunch al cavo", serie: "3", ripetizioni: "15", recupero: "45\"", noteTecniche: "" },
                { nome: "Plank laterale", serie: "3", ripetizioni: "30\"+30\"", recupero: "30\"", noteTecniche: "" },
                { nome: "Tapis roulant in salita", serie: "1", ripetizioni: "20'", recupero: "-", noteTecniche: "Pendenza 8-10%" },
              ],
            },
          ],
        }),
      },
    });
  }

}

