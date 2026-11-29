/**
 * Ponte sicuro tra la pagina e il programma desktop: espone solo poche funzioni
 * (window.gymDesktop), senza dare alla pagina accesso a Node.js.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gymDesktop", {
  salvaPdf: (url, nomeFile) => ipcRenderer.invoke("salva-pdf", url, nomeFile),
  versione: () => ipcRenderer.invoke("versione"),
  controllaAggiornamenti: () => ipcRenderer.invoke("controlla-aggiornamenti"),
});
