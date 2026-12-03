import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, protocol, safeStorage, session, shell } from "electron";
import { rendererFile } from "./files.mjs";
import { server } from "./server.mjs";
import { desktopSession, isToken } from "./session.mjs";

const scheme = "tastik";
const appUrl = `${scheme}://app/`;
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self'",
  `connect-src 'self'${server ? ` ${server}` : ""} https://api.revenuecat.com https://us.i.posthog.com`,
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

protocol.registerSchemesAsPrivileged([
  { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

/** @param {URL} url */
function isAppUrl(url) {
  return url.protocol === `${scheme}:` && url.host === "app" && !url.username && !url.password;
}

/** @param {Request} request */
async function serve(request) {
  const url = new URL(request.url);
  if (!isAppUrl(url)) return new Response(null, { status: 403 });
  if (request.method !== "GET") return new Response(null, { status: 405 });
  const { file, contentType } = rendererFile(url.pathname);
  try {
    const data = await readFile(join(app.getAppPath(), "renderer", file));
    return new Response(data, {
      headers: {
        "content-type": contentType,
        "content-security-policy": csp,
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

app.on("window-all-closed", () => app.quit());

void app
  .whenReady()
  .then(async () => {
    protocol.handle(scheme, serve);
    const signIn = desktopSession({
      file: join(app.getPath("userData"), "session"),
      encryptor: safeStorage,
      platform: process.platform,
    });
    /** @param {Electron.IpcMainInvokeEvent} event */
    const fromApp = (event) => {
      const url = URL.parse(event.senderFrame?.url ?? "");
      return url !== null && isAppUrl(url);
    };
    ipcMain.handle("session:get", (event) => (fromApp(event) ? signIn.get() : null));
    ipcMain.handle("session:set", (event, token) => {
      if (!fromApp(event) || !isToken(token)) throw new Error("Refused a session change.");
      return signIn.set(token);
    });
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, respond) =>
      respond(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);

    const window = new BrowserWindow({
      width: 1100,
      height: 760,
      minWidth: 360,
      minHeight: 480,
      title: "Tastik",
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: false,
        preload: join(import.meta.dirname, "preload.cjs"),
      },
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      if (URL.parse(url)?.protocol === "https:") void shell.openExternal(url);
      return { action: "deny" };
    });
    window.webContents.on("will-frame-navigate", (event) => {
      const target = URL.parse(event.url);
      if (!event.isMainFrame || !target || !isAppUrl(target)) {
        event.preventDefault();
        console.info("Blocked navigation outside the app.");
      }
    });
    window.webContents.on("will-redirect", (event) => event.preventDefault());
    await window.loadURL(appUrl);
    window.show();
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
