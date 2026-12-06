const { contextBridge, ipcRenderer } = require("electron");

const titleBarArgument = "--tastik-title-bar=";

contextBridge.exposeInMainWorld("tastikDesktop", {
  titleBar: process.argv
    .find((argument) => argument.startsWith(titleBarArgument))
    ?.slice(titleBarArgument.length),
  session: {
    get: () => ipcRenderer.invoke("session:get"),
    /** @param {string | null} token */
    set: (token) => ipcRenderer.invoke("session:set", token),
  },
  /** @param {(path: string) => void} listener */
  onOpen: (listener) => {
    ipcRenderer.on("app:open", (_event, path) => listener(path));
  },
});
