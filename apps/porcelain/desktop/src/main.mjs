import { randomBytes } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { desktopOrigin, localDaemonModes } from "@porcelain/contracts";
import { webPage } from "@porcelain/daemon/web-page";
import { accountOrigin } from "@porcelain/daemon/config";
import { app, BrowserWindow, ipcMain, Menu, protocol, safeStorage, session, shell } from "electron";
import { z } from "zod";
import { accountWindow } from "./account-window.ts";
import { machineConnection, machineSchema } from "./connection.ts";
import { daemonPrograms } from "./daemon-program.ts";
import { forward } from "./forward.ts";
import { localDaemon } from "./local-daemon.ts";
import { menuTemplate } from "./menu.ts";
import { answerPage, nothing } from "./requests.ts";
import { sealedFile } from "./sealed.ts";
import { keptSettings } from "./settings.ts";
import { appAddress, isTicket, linkedPath, mayOpen, ticketAddress } from "./window-rules.ts";

const { protocol: schemeWithColon } = new URL(desktopOrigin);
const scheme = schemeWithColon.slice(0, -1);
const windowKey = randomBytes(32).toString("base64url");

protocol.registerSchemesAsPrivileged([
  {
    scheme,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();

/** @type {BrowserWindow | undefined} */
let window;

/** @param {readonly string[]} argv */
const linkedPathIn = (argv) => argv.map(linkedPath).find(Boolean);
let startPath = linkedPathIn(process.argv);

/** @type {(path: string) => string} */
let addressOf = (path) => desktopOrigin + path;

/** @param {BrowserWindow} shown @param {string} address */
const show = (shown, address) => void shown.loadURL(address).catch(() => {});

/** @param {string | undefined} path */
function openPath(path) {
  if (!window) {
    startPath = path ?? startPath;
    return;
  }
  if (window.isMinimized()) window.restore();
  window.focus();
  if (path) show(window, addressOf(path));
}

app.on("open-url", (event, link) => {
  event.preventDefault();
  openPath(linkedPath(link));
});
app.on("second-instance", (_event, argv) => openPath(linkedPathIn(argv)));
app.on("window-all-closed", () => app.quit());

/** @param {string} url */
async function openOutside(url) {
  if (app.isPackaged) return shell.openExternal(url);
  await appendFile(join(app.getPath("userData"), "opened-in-browser.txt"), `${url}\n`);
}

const aborted = -3;
const outside = new Set(["http:", "https:", "mailto:"]);

/** @param {string} address */
function handOver(address) {
  const url = URL.parse(address);
  if (url && outside.has(url.protocol)) void openOutside(url.href);
}

/** @param {ReturnType<typeof accountWindow>} away */
function openWindow(away) {
  const opened = new BrowserWindow({
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 16, y: 18 } }
      : {}),
    name: "main",
    windowStatePersistence: true,
    width: 1360,
    height: 860,
    minWidth: 360,
    minHeight: 480,
    title: "Porcelain 2",
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      preload: join(import.meta.dirname, "preload.cjs"),
    },
  });
  const { webContents } = opened;
  /** @param {string} address @param {boolean} isMainFrame */
  const mayGo = (address, isMainFrame) =>
    mayOpen(address, isMainFrame) || away.mayOpen(address, isMainFrame);
  webContents.setWindowOpenHandler(({ url }) => {
    handOver(url);
    return { action: "deny" };
  });
  webContents.on("will-frame-navigate", (event) => {
    if (event.isMainFrame) away.follow(webContents.getURL(), event.url);
    if (mayGo(event.url, event.isMainFrame)) return;
    event.preventDefault();
    if (event.isMainFrame) handOver(event.url);
  });
  webContents.on("will-redirect", (event) => {
    if (!mayGo(event.url, event.isMainFrame)) event.preventDefault();
  });
  /** @param {string} address */
  const sayUnreachable = (address) => {
    if (away.isOurs(address)) show(opened, `${desktopOrigin}/`);
  };
  webContents.on("did-fail-load", (_event, code, _reason, address, isMainFrame) => {
    if (isMainFrame && code !== aborted) sayUnreachable(address);
  });
  webContents.on("did-navigate", (_event, address, status) => {
    if (status >= 500) sayUnreachable(address);
  });
  return opened;
}

async function start() {
  if (!primary) return;
  if (app.isPackaged) app.setAsDefaultProtocolClient(scheme);
  const appFolder = app.getAppPath();
  const userData = app.getPath("userData");
  const settings = keptSettings(join(userData, "settings.json"));

  const { PORCELAIN_DATA_DIR, PORCELAIN_PORT } = process.env;
  const programs = daemonPrograms({
    appFolder,
    version: app.getVersion(),
    chosenFolder: PORCELAIN_DATA_DIR || (app.isPackaged ? undefined : join(userData, "daemon")),
    port: PORCELAIN_PORT || (app.isPackaged ? "4920" : "0"),
  });
  const local = localDaemon({
    mode: settings.read().mode,
    keep: (mode) => settings.keep({ mode }),
    runners: programs.runners,
    answers: () => programs.answers(),
    address: programs.address,
  });
  app.on("will-quit", (event) => {
    event.preventDefault();
    void local.quit().finally(() => app.exit(0));
  });

  const connection = machineConnection({
    sealed: sealedFile(join(userData, "machine"), safeStorage, process.platform),
    using: settings.read().using,
    keep: (using) => settings.keep({ using }),
    async local() {
      await local.settled();
      return programs.machine();
    },
  });

  const away = accountWindow({
    account: accountOrigin(),
    computer: settings.read().computer,
    keep: (computer) => settings.keep({ computer }),
  });
  addressOf = (path) => (connection.usesAccount() ? away.page(path) : desktopOrigin + path);

  /** @param {string} permission @param {string} address */
  const mayUse = (permission, address) =>
    permission === "clipboard-sanitized-write" &&
    (appAddress(address) !== undefined || away.isOurs(address));

  const notConnected = () => Response.json({ error: "not_connected" }, { status: 401 });
  protocol.handle(scheme, async (request) => {
    const url = appAddress(request.url);
    if (!url) return new Response(null, { status: 403 });
    if (!url.pathname.startsWith("/api/")) {
      return webPage(request, join(appFolder, "renderer"), ticketAddress);
    }
    const hasKey = request.headers.get("authorization") === `Bearer ${windowKey}`;
    if (!hasKey && !(isTicket(url) && request.method === "GET")) return notConnected();
    const machine = await connection.target();
    if (!machine) return notConnected();
    return forward(request, machine).catch(() => Response.error());
  });

  session.defaultSession.setPermissionRequestHandler((contents, permission, respond) =>
    respond(mayUse(permission, contents.getURL())),
  );
  session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) =>
    mayUse(permission, `${origin}/`),
  );

  answerPage(ipcMain, "window-key", nothing, () => windowKey);
  answerPage(ipcMain, "connection", nothing, () => connection.read());
  answerPage(ipcMain, "connect", machineSchema, (machine) => connection.connect(machine));
  answerPage(ipcMain, "open-account", nothing, () => {
    connection.use("account");
    if (window) show(window, away.computers);
  });
  answerPage(ipcMain, "use", z.enum(["local", "remote"]), (using) => connection.use(using));
  answerPage(ipcMain, "disconnect", nothing, () => connection.disconnect());
  answerPage(ipcMain, "local-daemon", nothing, () => local.read());
  answerPage(ipcMain, "run-local-daemon", z.enum(localDaemonModes), async (mode) => {
    if (mode === "off") await connection.leaveLocal();
    return local.run(mode);
  });

  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      menuTemplate({
        platform: process.platform,
        languages: app.getPreferredSystemLanguages(),
        open: openPath,
        openThisComputer: () => {
          if (window) show(window, `${desktopOrigin}/settings`);
        },
        travel: (way) => {
          const history = window?.webContents.navigationHistory;
          if (way === "back") history?.goBack();
          else history?.goForward();
        },
      }),
    ),
  );
  window = openWindow(away);
  window.once("ready-to-show", () => window?.show());
  show(window, addressOf(startPath ?? "/"));
}

void app
  .whenReady()
  .then(start)
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
