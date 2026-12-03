const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tastikDesktop", {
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
