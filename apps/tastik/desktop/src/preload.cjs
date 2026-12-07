const { contextBridge, ipcRenderer } = require("electron");

const titleBarArgument = "--tastik-title-bar=";
const signInArgument = "--tastik-sign-in-in-browser";

contextBridge.exposeInMainWorld("tastikDesktop", {
  titleBar: process.argv
    .find((argument) => argument.startsWith(titleBarArgument))
    ?.slice(titleBarArgument.length),
  session: {
    get: () => ipcRenderer.invoke("session:get"),
    /** @param {string | null} token */
    set: (token) => ipcRenderer.invoke("session:set", token),
  },
  signIn: process.argv.includes(signInArgument)
    ? {
        /** @param {string} provider */
        start: (provider) => ipcRenderer.invoke("sign-in:start", provider),
        cancel: () => ipcRenderer.invoke("sign-in:cancel"),
      }
    : undefined,
  /** @param {(path: string) => void} listener */
  onOpen: (listener) => {
    ipcRenderer.on("app:open", (_event, path) => listener(path));
  },
});
