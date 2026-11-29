const { contextBridge, ipcRenderer } = require("electron");

/** @type {import("@hello/web/platform/bridge").PlatformBridge} */
const bridge = {
  exportGreetings: (greetings) => ipcRenderer.invoke("hello:export-greetings", greetings),
};

contextBridge.exposeInMainWorld("helloPlatform", bridge);
