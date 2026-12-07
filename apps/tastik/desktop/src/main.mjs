import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, net, protocol, safeStorage, session, shell } from "electron";
import electronUpdater from "electron-updater";
import { rendererFile } from "./files.mjs";
import { linkedPath, linkedPathIn } from "./links.mjs";
import { desktopSession, isToken } from "./session.mjs";
import { releases, server } from "./settings.mjs";
import { titleBarArgument, titleBarFor } from "./title-bar.mjs";
import { appUpdates, channelFile, versionArgument } from "./updates.mjs";

const scheme = "tastik";
const appUrl = `${scheme}://app/`;
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' blob:",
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

/**
 * Where a packaged release build looks for updates. A development build, a package made
 * without the release list's address, and a Linux build that isn't an AppImage have none, so
 * the app says updates are unavailable.
 */
function releaseFeed() {
  const channel = channelFile(process.platform, process.arch);
  if (releases === null || channel === undefined) return undefined;
  const updater = electronUpdater.autoUpdater;
  if (!updater.isUpdaterActive()) return undefined;
  updater.autoDownload = false;
  return { updater, releases, channel };
}

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();

/** @type {BrowserWindow | undefined} */
let window;
let startPath = linkedPathIn(process.argv);

/** @param {string | undefined} path */
function openPath(path) {
  if (!window) {
    startPath = path ?? startPath;
    return;
  }
  if (window.isMinimized()) window.restore();
  window.focus();
  if (path !== undefined) window.webContents.send("app:open", path);
}

app.on("open-url", (event, link) => {
  event.preventDefault();
  openPath(linkedPath(link));
});
app.on("second-instance", (_event, argv) => openPath(linkedPathIn(argv)));
app.on("window-all-closed", () => app.quit());

void app
  .whenReady()
  .then(async () => {
    if (!primary) return;
    if (app.isPackaged) app.setAsDefaultProtocolClient(scheme);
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
    const updates = appUpdates({
      feed: releaseFeed(),
      running: app.getVersion(),
      fetch: (url, init) => net.fetch(url, init),
      receive: (state) => window?.webContents.send("updates:state", state),
    });
    ipcMain.handle("updates:read", (event) => (fromApp(event) ? updates.read() : null));
    ipcMain.handle("updates:check", (event) => (fromApp(event) ? updates.check() : undefined));
    ipcMain.handle("updates:install", (event) => (fromApp(event) ? updates.install() : undefined));
    /**
     * @param {string} permission
     * @param {string} origin
     */
    const allowed = (permission, origin) => {
      const url = URL.parse(origin);
      return permission === "clipboard-sanitized-write" && url !== null && isAppUrl(url);
    };
    session.defaultSession.setPermissionRequestHandler((contents, permission, respond) =>
      respond(allowed(permission, contents.getURL())),
    );
    session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) =>
      allowed(permission, origin),
    );

    const titleBar = titleBarFor(process.platform);
    window = new BrowserWindow({
      ...titleBar.options,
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
        additionalArguments: [
          `${titleBarArgument}${titleBar.titleBar}`,
          `${versionArgument}${app.getVersion()}`,
        ],
      },
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      const protocol = URL.parse(url)?.protocol;
      if (protocol === "https:" || protocol === "http:") void shell.openExternal(url);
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
    await window.loadURL(new URL(startPath ?? "/", appUrl).href);
    window.show();
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
