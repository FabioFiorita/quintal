const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tastikDesktop", {
  session: {
    get: () => ipcRenderer.invoke("session:get"),
    /** @param {string | null} token */
    set: (token) => ipcRenderer.invoke("session:set", token),
  },
});
