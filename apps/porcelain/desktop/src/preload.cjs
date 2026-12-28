const { contextBridge, ipcRenderer } = require("electron");

/**
 * @param {string} channel
 * @returns {(input?: unknown) => Promise<any>}
 */
const ask = (channel) => (input) => ipcRenderer.invoke(channel, input);

/** @type {import("@porcelain/contracts").DesktopBridge} */
const bridge = {
  titleBar: process.platform === "darwin" ? "inset" : "system",
  windowKey: ask("window-key"),
  connection: ask("connection"),
  connect: ask("connect"),
  use: ask("use"),
  disconnect: ask("disconnect"),
  localDaemon: ask("local-daemon"),
  runLocalDaemon: ask("run-local-daemon"),
};

contextBridge.exposeInMainWorld("porcelainDesktop", bridge);
