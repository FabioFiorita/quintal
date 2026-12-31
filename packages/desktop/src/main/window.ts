import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { factsArgument } from "../contracts/window-facts.ts";
import type { AppPages } from "./pages.ts";
import { titleBarFor } from "./title-bar.ts";

const outside = new Set(["http:", "https:", "mailto:"]);

export function openWindow({
  name,
  size,
  server,
  pages,
  openInBrowser,
}: {
  name: string;
  size: { width: number; height: number };
  server: string;
  pages: AppPages;
  openInBrowser: (url: string) => Promise<void>;
}) {
  const { titleBar, options } = titleBarFor(process.platform);
  const window = new BrowserWindow({
    ...options,
    ...size,
    name: "main",
    windowStatePersistence: true,
    minWidth: 360,
    minHeight: 480,
    title: name,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      preload: join(app.getAppPath(), "preload.cjs"),
      additionalArguments: [factsArgument({ titleBar, version: app.getVersion(), server })],
    },
  });
  const handOver = (address: string) => {
    const url = URL.parse(address);
    if (url && outside.has(url.protocol)) void openInBrowser(url.href);
  };
  const { webContents } = window;
  webContents.setWindowOpenHandler(({ url }) => {
    handOver(url);
    return { action: "deny" };
  });
  webContents.on("will-frame-navigate", (event) => {
    if (!event.isMainFrame || pages.isPage(event.url)) return;
    event.preventDefault();
    handOver(event.url);
  });
  webContents.on("will-redirect", (event) => {
    if (event.isMainFrame) event.preventDefault();
  });
  return window;
}
