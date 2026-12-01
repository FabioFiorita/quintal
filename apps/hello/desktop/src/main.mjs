import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { greetingsSchema } from "@hello/contracts";
import { serializeGreetings } from "@hello/contracts/greetings/export";
import { app, BrowserWindow, dialog, ipcMain, protocol, session } from "electron";

import { forwardApiRequest, readApiOrigin } from "./api.mjs";

const appUrl = "hello://app/";
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "connect-src 'self' https://us.i.posthog.com",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

protocol.registerSchemesAsPrivileged([
  { scheme: "hello", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

/** @param {URL} url */
function isAppUrl(url) {
  return url.protocol === "hello:" && url.host === "app" && !url.username && !url.password;
}

/**
 * @param {Request} request
 * @param {URL} apiOrigin
 */
async function serve(request, apiOrigin) {
  const url = new URL(request.url);
  if (!isAppUrl(url)) return new Response(null, { status: 403 });
  if (url.pathname.startsWith("/api/")) return forwardApiRequest(request, url, apiOrigin);

  if (request.method !== "GET") return new Response(null, { status: 405 });
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  if (path !== "/index.html" && !/^\/assets\/[\w-]+\.(?:js|css)$/.test(path)) {
    return new Response(null, { status: 404 });
  }
  const contentType = path.endsWith(".js")
    ? "text/javascript"
    : path.endsWith(".css")
      ? "text/css"
      : "text/html";
  const data = await readFile(join(app.getAppPath(), "renderer", path.slice(1)));
  return new Response(data, {
    headers: {
      "content-type": contentType,
      "content-security-policy": csp,
      "x-content-type-options": "nosniff",
    },
  });
}

/** @param {BrowserWindow} window */
function registerExport(window) {
  ipcMain.handle("hello:export-greetings", async (event, input) => {
    const frame = event.senderFrame;
    if (
      !frame ||
      event.sender !== window.webContents ||
      frame !== window.webContents.mainFrame ||
      frame.url !== appUrl
    ) {
      throw new Error("Export requests must come from the app window.");
    }

    const greetings = greetingsSchema.parse(input);
    const choice = await dialog.showSaveDialog(window, {
      defaultPath: "greetings.json",
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (choice.canceled || !choice.filePath) return { status: "cancelled" };
    await writeFile(choice.filePath, serializeGreetings(greetings), "utf8");
    return { status: "saved", location: choice.filePath };
  });
}

app.on("window-all-closed", () => app.quit());

void app
  .whenReady()
  .then(async () => {
    const manifest = JSON.parse(await readFile(join(app.getAppPath(), "package.json"), "utf8"));
    const apiOrigin = readApiOrigin(
      process.env.HELLO_DESKTOP_API_ORIGIN,
      manifest.development === true,
    );
    protocol.handle("hello", (request) => serve(request, apiOrigin));
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, respond) =>
      respond(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);

    const window = new BrowserWindow({
      width: 1100,
      height: 760,
      title: "Hello",
      show: false,
      webPreferences: {
        preload: join(app.getAppPath(), "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: false,
      },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-frame-navigate", (event) => {
      if (!event.isMainFrame || event.url !== appUrl) {
        event.preventDefault();
        console.info("Blocked navigation outside the app page.");
      }
    });
    window.webContents.on("will-redirect", (event) => event.preventDefault());
    registerExport(window);
    await window.loadURL(appUrl);
    window.show();
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
