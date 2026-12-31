import { readFileSync } from "node:fs";
import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import type { Translate } from "@quintal/i18n";
import { pickLocale, type Locale } from "@quintal/i18n/locales";
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  net,
  protocol,
  safeStorage,
  session,
  shell,
} from "electron";
import electronUpdater from "electron-updater";
import { productReleases } from "../contracts/releases.ts";
import {
  desktopSettingsSchema,
  settingsFile,
  type DesktopSettings,
} from "../contracts/settings.ts";
import { answersFor, nothing, type Answers } from "./answers.ts";
import type { ContentSources } from "./content-policy.ts";
import { menuTemplate } from "./menu.ts";
import { appPages, type AppPages } from "./pages.ts";
import { desktopSession, tokenSchema } from "./session.ts";
import { desktopSignIn, isSignInLink, providerSchema } from "./sign-in.ts";
import { appUpdates, checkEverySixHours, updateFileFor, type Feed } from "./updates.ts";
import { openWindow } from "./window.ts";

export interface DesktopProduct {
  readonly product: string;
  readonly size: { readonly width: number; readonly height: number };
  readonly settingsPath: string;
  readonly translator: (locale: Locale) => Translate;
  readonly linkedPath: (link: string) => string | undefined;
  readonly content?: (server: string) => ContentSources;
  readonly start?: (desktop: OpenDesktop) => void;
}

export interface OpenDesktop {
  readonly server: string;
  readonly version: string;
  readonly appFolder: string;
  readonly userFolder: string;
  readonly isPackaged: boolean;
  readonly answer: Answers;
  readonly beforeQuit: (finish: () => Promise<unknown>) => void;
}

/** Where each product's server keeps its web app, which the window shows without this part. */
const webApp = "/app";

async function openInBrowser(url: string) {
  if (app.isPackaged) return shell.openExternal(url);
  await appendFile(join(app.getPath("userData"), "opened-in-browser.txt"), `${url}\n`);
}

function feedFrom(updates: DesktopSettings["updates"]): Feed | undefined {
  const updateFile = updateFileFor(process.platform, process.arch);
  if (!updates?.platforms.includes(process.platform) || updateFile === undefined) return undefined;
  const updater = electronUpdater.autoUpdater;
  if (!updater.isUpdaterActive()) return undefined;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  return { updater, from: updates.from, updateFile };
}

function allowOnlyCopying({ isPage }: AppPages) {
  const allowed = (permission: string, address: string) =>
    permission === "clipboard-sanitized-write" && isPage(address);
  session.defaultSession.setPermissionRequestHandler((contents, permission, respond) =>
    respond(allowed(permission, contents.getURL())),
  );
  session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) =>
    allowed(permission, origin),
  );
}

export function startDesktop(product: DesktopProduct) {
  const folder = app.getAppPath();
  const {
    name,
    scheme,
    server,
    updates: updatesFrom,
  } = desktopSettingsSchema.parse(JSON.parse(readFileSync(join(folder, settingsFile), "utf8")));
  const pages = appPages({
    scheme,
    folder: join(folder, "renderer"),
    server,
    content: product.content?.(server),
  });
  protocol.registerSchemesAsPrivileged([
    { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);

  const linkedPath = (link: string) =>
    link.startsWith(`${scheme}://`) ? product.linkedPath(link.slice(scheme.length + 3)) : undefined;

  let window: BrowserWindow | undefined;
  let signIn: ReturnType<typeof desktopSignIn> | undefined;
  let startPath = process.argv.map(linkedPath).find(Boolean);

  function openPath(path: string | undefined) {
    if (!window) {
      startPath = path ?? startPath;
      return;
    }
    if (window.isMinimized()) window.restore();
    window.focus();
    if (path === undefined) return;
    const { webContents } = window;
    const send = () => webContents.send("app:open", path);
    if (webContents.isLoadingMainFrame()) webContents.once("did-finish-load", send);
    else send();
  }

  function receive(links: readonly string[]) {
    const signInLink = links.find((link) => isSignInLink(scheme, link));
    openPath(signInLink ? undefined : links.map(linkedPath).find(Boolean));
    if (signInLink) void signIn?.finish(signInLink);
  }

  function travel(way: "back" | "forward") {
    const history = window?.webContents.navigationHistory;
    if (way === "back") history?.goBack();
    else history?.goForward();
  }

  function answerAccount(answer: Answers) {
    const stored = desktopSession({
      file: join(app.getPath("userData"), "session"),
      encryptor: safeStorage,
      platform: process.platform,
    });
    const signingIn = desktopSignIn({
      server,
      openInBrowser,
      send: (input, init) => net.fetch(input, init),
      keep: (token) => stored.set(token),
    });
    signIn = signingIn;
    answer("session:get", nothing, () => stored.get());
    answer("session:set", tokenSchema.nullable(), (token) => stored.set(token));
    answer("sign-in:start", providerSchema, (provider) => signingIn.start(provider));
    answer("sign-in:cancel", nothing, () => signingIn.cancel());
  }

  function answerUpdates(answer: Answers) {
    const feed = feedFrom(updatesFrom);
    const updates = appUpdates({
      feed,
      releases: productReleases(product.product),
      running: app.getVersion(),
      fetch: (url, init) => net.fetch(url, init),
      receive: (state) => {
        if (window && !window.isDestroyed()) window.webContents.send("updates:state", state);
      },
    });
    answer("updates:read", nothing, () => updates.read());
    answer("updates:check", nothing, () => updates.check());
    answer("updates:install", nothing, () => updates.install());
    return () => {
      if (feed)
        app.once(
          "will-quit",
          checkEverySixHours(() => updates.check()),
        );
    };
  }

  async function open() {
    if (app.isPackaged) app.setAsDefaultProtocolClient(scheme);
    protocol.handle(scheme, (request) => pages.serve(request));
    allowOnlyCopying(pages);
    const answer = answersFor(ipcMain, pages.isPage);
    answerAccount(answer);
    const checkForUpdates = answerUpdates(answer);
    product.start?.({
      server,
      version: app.getVersion(),
      appFolder: folder,
      userFolder: app.getPath("userData"),
      isPackaged: app.isPackaged,
      answer,
      beforeQuit: (finish) =>
        app.on("will-quit", (event) => {
          event.preventDefault();
          void finish().finally(() => app.exit(0));
        }),
    });
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        menuTemplate({
          name,
          platform: process.platform,
          t: product.translator(pickLocale(app.getPreferredSystemLanguages())),
          settingsPath: product.settingsPath,
          open: openPath,
          travel,
        }),
      ),
    );
    window = openWindow({ name, size: product.size, server, pages, openInBrowser });
    await window.loadURL(pages.at(startPath ?? "/"));
    window.show();
    checkForUpdates();
  }

  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on("open-url", (event, link) => {
    event.preventDefault();
    receive([link]);
  });
  app.on("continue-activity", (event, _type, _userInfo, { webpageURL }) => {
    const url = webpageURL === undefined ? null : URL.parse(webpageURL);
    if (url?.origin !== server) return;
    event.preventDefault();
    openPath(`${url.pathname.slice(webApp.length) || "/"}${url.search}`);
  });
  app.on("second-instance", (_event, argv) => receive(argv));
  app.on("window-all-closed", () => app.quit());
  void app
    .whenReady()
    .then(open)
    .catch((error: unknown) => {
      console.error(error);
      app.exit(1);
    });
}
