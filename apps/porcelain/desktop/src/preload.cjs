const { contextBridge, ipcRenderer } = require("electron");

/**
 * @param {string} channel
 * @returns {(input?: unknown) => Promise<any>}
 */
const ask = (channel) => (input) => ipcRenderer.invoke(channel, input);

/** @type {import("@porcelain/contracts").DesktopBridge} */
const bridge = {
  windowKey: ask("window-key"),
  connection: ask("connection"),
  connect: ask("connect"),
  openAccount: ask("open-account"),
  use: ask("use"),
  disconnect: ask("disconnect"),
  localDaemon: ask("local-daemon"),
  runLocalDaemon: ask("run-local-daemon"),
};

contextBridge.exposeInMainWorld(
  "porcelainTitleBar",
  process.platform === "darwin" ? "inset" : "system",
);
if (window.location.protocol === "porcelain-v2:") {
  contextBridge.exposeInMainWorld("porcelainDesktop", bridge);
}
