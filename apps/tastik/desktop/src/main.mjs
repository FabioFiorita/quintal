import { appendFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, net, protocol, safeStorage, session, shell } from "electron";
import electronUpdater from "electron-updater";
import { rendererFile } from "./files.mjs";
import { linkedPath, linkedPathIn } from "./links.mjs";
import { desktopSession, isToken } from "./session.mjs";
import { desktopSignIn, isSignInLink, isSignInProvider } from "./sign-in.mjs";
import { releases, server } from "./settings.mjs";
import { titleBarArgument, titleBarFor } from "./title-bar.mjs";
import { startUpdateChecks } from "./update-scheduler.mjs";
import { appUpdates, channelFile, versionArgument } from "./updates.mjs";

const signInArgument = "--tastik-sign-in-in-browser";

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

function releaseFeed() {
  const channel = channelFile(process.platform, process.arch);
  if (releases === null || channel === undefined) return undefined;
  if (!releases.platforms.includes(process.platform)) return undefined;
  const updater = electronUpdater.autoUpdater;
  if (!updater.isUpdaterActive()) return undefined;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  return { updater, releases: releases.list, channel };
}

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();

/** @type {BrowserWindow | undefined} */
let window;
let startPath = linkedPathIn(process.argv);

/** @param {string} url */
async function recordInsteadOfOpening(url) {
  await appendFile(join(app.getPath("userData"), "opened-in-browser.txt"), `${url}\n`);
  console.info(`Recorded instead of opening the browser: ${url}`);
}

/** @param {string} url */
const openInBrowser = (url) =>
  app.isPackaged ? shell.openExternal(url) : recordInsteadOfOpening(url);

/** @type {ReturnType<typeof desktopSignIn> | undefined} */
let signIn;

/** @param {readonly string[]} argv */
function signInLinkIn(argv) {
  return argv.find((argument) => isSignInLink(argument));
}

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

/** @param {string} link */
function finishSignIn(link) {
  openPath(undefined);
  void signIn?.finish(link);
}

app.on("open-url", (event, link) => {
  event.preventDefault();
  if (isSignInLink(link)) finishSignIn(link);
  else openPath(linkedPath(link));
});
app.on("second-instance", (_event, argv) => {
  const link = signInLinkIn(argv);
  if (link) finishSignIn(link);
  else openPath(linkedPathIn(argv));
});
app.on("window-all-closed", () => app.quit());

void app
  .whenReady()
  .then(async () => {
    if (!primary) return;
    if (app.isPackaged) app.setAsDefaultProtocolClient(scheme);
    protocol.handle(scheme, serve);
    const stored = desktopSession({
      file: join(app.getPath("userData"), "session"),
      encryptor: safeStorage,
      platform: process.platform,
    });
    if (server) {
      signIn = desktopSignIn({
        server,
        openInBrowser,
        send: (input, init) => net.fetch(input, init),
        keep: (token) => stored.set(token),
        now: () => Date.now(),
      });
    }
    /** @param {Electron.IpcMainInvokeEvent} event */
    const fromApp = (event) => {
      const url = URL.parse(event.senderFrame?.url ?? "");
      return url !== null && isAppUrl(url);
    };
    ipcMain.handle("session:get", (event) => (fromApp(event) ? stored.get() : null));
    ipcMain.handle("session:set", (event, token) => {
      if (!fromApp(event) || !isToken(token)) throw new Error("Refused a session change.");
      return stored.set(token);
    });
    ipcMain.handle("sign-in:start", (event, provider) => {
      if (!fromApp(event) || !signIn || !isSignInProvider(provider)) {
        throw new Error("Refused a sign-in.");
      }
      return signIn.start(provider);
    });
    ipcMain.handle("sign-in:cancel", (event) => {
      if (fromApp(event)) signIn?.cancel();
    });
    const feed = releaseFeed();
    const updates = appUpdates({
      feed,
      running: app.getVersion(),
      fetch: (url, init) => net.fetch(url, init),
      receive: (state) => {
        if (window && !window.isDestroyed()) window.webContents.send("updates:state", state);
      },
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
          ...(signIn ? [signInArgument] : []),
          `${versionArgument}${app.getVersion()}`,
        ],
      },
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      const protocol = URL.parse(url)?.protocol;
      if (protocol === "https:" || protocol === "http:") void openInBrowser(url);
      return { action: "deny" };
    });
    window.webContents.on("will-frame-navigate", (event) => {
      const target = URL.parse(event.url);
      if (target?.protocol === "mailto:") {
        event.preventDefault();
        void openInBrowser(target.href);
      } else if (!event.isMainFrame || !target || !isAppUrl(target)) {
        event.preventDefault();
        console.info("Blocked navigation outside the app.");
      }
    });
    window.webContents.on("will-redirect", (event) => event.preventDefault());
    await window.loadURL(new URL(startPath ?? "/", appUrl).href);
    window.show();
    if (feed)
      app.once(
        "will-quit",
        startUpdateChecks(() => updates.check()),
      );
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
