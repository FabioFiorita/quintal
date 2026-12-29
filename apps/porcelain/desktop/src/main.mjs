import { randomBytes } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { desktopOrigin, localDaemonModes, machineChoices } from "@porcelain/contracts";
import { webPage } from "@porcelain/daemon/web-page";
import { app, BrowserWindow, ipcMain, Menu, protocol, safeStorage, session, shell } from "electron";
import { z } from "zod";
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

/** @param {BrowserWindow} shown @param {string} path */
const show = (shown, path) => void shown.loadURL(desktopOrigin + path).catch(() => {});

/** @param {string | undefined} path */
function openPath(path) {
  if (!window) {
    startPath = path ?? startPath;
    return;
  }
  if (window.isMinimized()) window.restore();
  window.focus();
  if (path) show(window, path);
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
    if (event.isMainFrame) handOver(event.url);
  });
  webContents.on("will-redirect", (event) => {
    if (!mayOpen(event.url, event.isMainFrame)) event.preventDefault();
  });
  return opened;
}

/** @param {string} permission @param {string} address */
const mayUse = (permission, address) =>
  permission === "clipboard-sanitized-write" && appAddress(address) !== undefined;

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
  answerPage(ipcMain, "use", z.enum(machineChoices), (using) => connection.use(using));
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
  show(window, startPath ?? "/");
}

void app
  .whenReady()
  .then(start)
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
