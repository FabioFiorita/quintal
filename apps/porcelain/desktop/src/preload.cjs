const { contextBridge, ipcRenderer } = require("electron");

/**
 * @param {string} channel
 * @returns {(input?: unknown) => Promise<any>}
 */
const ask = (channel) => (input) => ipcRenderer.invoke(channel, input);

/** @type {import("@porcelain/contracts").DesktopBridge} */
const bridge = {
  localDaemon: ask("local-daemon"),
  runLocalDaemon: ask("run-local-daemon"),
  linkComputer: ask("link-computer"),
};

contextBridge.exposeInMainWorld(
  "porcelainTitleBar",
  process.platform === "darwin" ? "inset" : "system",
);
if (process.argv.includes(`--porcelain-site=${window.location.origin}`)) {
  contextBridge.exposeInMainWorld("porcelainDesktop", bridge);
}
