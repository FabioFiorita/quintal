import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { greetingsSchema } from "@hello/contracts";
import { serializeGreetings } from "@hello/web/platform/bridge";
import { app, BrowserWindow, dialog, ipcMain, protocol, session } from "electron";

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

/** @param {Request} request */
async function serve(request) {
  const url = new URL(request.url);
  if (!isAppUrl(url)) return new Response(null, { status: 403 });
  if (url.pathname === "/api/greetings" && ["GET", "POST"].includes(request.method)) {
    const worker = new URL(process.env.HELLO_DESKTOP_WORKER_URL ?? "http://127.0.0.1:8787");
    if (
      worker.protocol !== "http:" ||
      worker.hostname !== "127.0.0.1" ||
      worker.username ||
      worker.password
    ) {
      return new Response(null, { status: 502 });
    }
    try {
      return await fetch(new URL("/greetings", worker), {
        method: request.method,
        headers: { "content-type": "application/json" },
        body: request.method === "POST" ? await request.text() : undefined,
        redirect: "error",
      });
    } catch {
      return new Response(null, { status: 502 });
    }
  }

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
    protocol.handle("hello", serve);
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
