const { contextBridge, ipcRenderer } = require("electron");

const titleBarArgument = "--tastik-title-bar=";
const signInArgument = "--tastik-sign-in-in-browser";
const versionArgument = "--tastik-version=";

/** @param {string} prefix */
function argument(prefix) {
  return process.argv.find((value) => value.startsWith(prefix))?.slice(prefix.length);
}

contextBridge.exposeInMainWorld("tastikDesktop", {
  titleBar: argument(titleBarArgument),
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
  updates: {
    running: argument(versionArgument) ?? "",
    read: () => ipcRenderer.invoke("updates:read"),
    check: () => ipcRenderer.invoke("updates:check"),
    install: () => ipcRenderer.invoke("updates:install"),
    /** @param {(state: unknown) => void} listener */
    onState: (listener) => {
      /** @param {unknown} _event @param {unknown} state */
      const receive = (_event, state) => listener(state);
      ipcRenderer.on("updates:state", receive);
      return () => ipcRenderer.removeListener("updates:state", receive);
    },
  },
  /** @param {(path: string) => void} listener */
  onOpen: (listener) => {
    ipcRenderer.on("app:open", (_event, path) => listener(path));
  },
});
