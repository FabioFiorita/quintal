import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { desktopOrigin, localDaemonModes } from "@porcelain/contracts";
import { accountOrigin } from "@porcelain/daemon/config";
import { app, BrowserWindow, ipcMain, Menu, protocol, session, shell } from "electron";
import { z } from "zod";
import { daemonPrograms } from "./daemon-program.ts";
import { localDaemon } from "./local-daemon.ts";
import { menuTemplate } from "./menu.ts";
import { answersFor, nothing } from "./requests.ts";
import { keptMode } from "./settings.ts";
import { unreachablePage } from "./unreachable.ts";
import { linkedPath, windowRules } from "./window-rules.ts";

const { protocol: schemeWithColon } = new URL(desktopOrigin);
const scheme = schemeWithColon.slice(0, -1);
const site = accountOrigin();
const { isSite, mayOpen } = windowRules(site);

protocol.registerSchemesAsPrivileged([{ scheme, privileges: { standard: true, secure: true } }]);

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();

/** @type {BrowserWindow | undefined} */
let window;

/** @param {readonly string[]} argv */
const linkedPathIn = (argv) => argv.map(linkedPath).find(Boolean);
let startPath = linkedPathIn(process.argv);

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
  if (path) show(window, site + path);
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

function openWindow() {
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
      additionalArguments: [`--porcelain-site=${site}`],
    },
  });
  const { webContents } = opened;
  webContents.setWindowOpenHandler(({ url }) => {
    handOver(url);
    return { action: "deny" };
  });
  webContents.on("will-frame-navigate", (event) => {
    if (mayOpen(event.url, event.isMainFrame)) return;
    event.preventDefault();
    if (event.isMainFrame && !isSite(event.url)) handOver(event.url);
  });
  webContents.on("will-redirect", (event) => {
    if (!mayOpen(event.url, event.isMainFrame)) event.preventDefault();
  });
  /** @param {string} address */
  const sayUnreachable = (address) => {
    if (!isSite(address)) return;
    show(opened, `${desktopOrigin}/?retry=${encodeURIComponent(address)}`);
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
  const kept = keptMode(join(userData, "settings.json"));

  const { PORCELAIN_DATA_DIR, PORCELAIN_PORT } = process.env;
  const programs = daemonPrograms({
    appFolder,
    version: app.getVersion(),
    chosenFolder: PORCELAIN_DATA_DIR || (app.isPackaged ? undefined : join(userData, "daemon")),
    port: PORCELAIN_PORT || (app.isPackaged ? "4920" : "0"),
  });
  const local = localDaemon({
    mode: kept.read(),
    keep: kept.keep,
    runners: programs.runners,
    account: programs.account,
    address: programs.address,
  });
  app.on("will-quit", (event) => {
    event.preventDefault();
    void local.quit().finally(() => app.exit(0));
  });

  protocol.handle(scheme, (request) => {
    const retry = new URL(request.url).searchParams.get("retry") ?? "";
    return unreachablePage(isSite(retry) ? retry : site, app.getPreferredSystemLanguages());
  });

  /** @param {string} permission @param {string} address */
  const mayUse = (permission, address) =>
    permission === "clipboard-sanitized-write" && isSite(address);

  session.defaultSession.setPermissionRequestHandler((contents, permission, respond) =>
    respond(mayUse(permission, contents.getURL())),
  );
  session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) =>
    mayUse(permission, `${origin}/`),
  );

  const answer = answersFor(ipcMain, isSite);
  answer("local-daemon", nothing, () => local.read());
  answer("run-local-daemon", z.enum(localDaemonModes), (mode) => local.run(mode));
  answer("link-computer", nothing, programs.startLink);

  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      menuTemplate({
        platform: process.platform,
        languages: app.getPreferredSystemLanguages(),
        open: openPath,
        travel: (way) => {
          const history = window?.webContents.navigationHistory;
          if (way === "back") history?.goBack();
          else history?.goForward();
        },
      }),
    ),
  );
  window = openWindow();
  window.once("ready-to-show", () => window?.show());
  show(window, site + (startPath ?? "/"));
}

void app
  .whenReady()
  .then(start)
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
