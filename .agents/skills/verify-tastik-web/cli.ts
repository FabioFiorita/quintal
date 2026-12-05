import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { features } from "../../../apps/tastik/web/features.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "apps/tastik/web");
const vite = join(web, "node_modules/.bin/vite");
const exec = promisify(execFile);
const testStoreKey = "test_XBakuIvlETSdgBuLJmKPMcWLUkQ";
const browser = new BrowserDriver({
  initScript: fileURLToPath(new URL("./browser-setup.js", import.meta.url)),
});

class VerifyTastikWeb extends VerifyCli {
  private readonly withServer: boolean;

  constructor(withServer: boolean) {
    super(join(root, ".verify/tastik-web"));
    this.withServer = withServer;
  }

  protected override get startUsage() {
    return "start [--server]";
  }

  protected async checkDependencies() {
    try {
      await exec(vite, ["--version"], { cwd: web });
      await browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the web app.", {
        cause,
      });
    }
  }

  protected async launch(run: VerifyRun) {
    if (this.withServer) {
      return {
        file: process.execPath,
        args: [fileURLToPath(new URL("./serve.ts", import.meta.url)), "--port", String(run.port)],
        cwd: web,
        env: {
          ...process.env,
          TASTIK_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
          VITE_POSTHOG_KEY: "",
          VITE_TASTIK_API: "http",
          VITE_REVENUECAT_KEY: testStoreKey,
        },
      };
    }
    return {
      file: vite,
      args: ["--host", "127.0.0.1", "--port", String(run.port), "--strictPort"],
      cwd: web,
      env: {
        ...process.env,
        TASTIK_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
        VITE_POSTHOG_KEY: "",
      },
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/app/`, { signal: AbortSignal.timeout(500) });
      return response.ok && response.headers.get("content-type")?.startsWith("text/html") === true;
    } catch {
      return false;
    }
  }

  protected override cleanup(directory: string) {
    return browser.close(directory);
  }

  protected override targetCommands() {
    const readRun = (id: string) => this.readRun(id);
    const command = browser.command.bind(browser, readRun);
    return {
      features: { usage: "features", run: async () => features() },
      ...browser.commands(readRun),
      inspect: command("inspect", 0, () => [
        "eval",
        `({
          path: location.pathname,
          language: document.documentElement.lang,
          title: document.title,
          heading: document.querySelector("h1")?.textContent ?? null,
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        })`,
      ]),
      scheme: command("scheme <light|dark>", 1, ([scheme]) => {
        if (scheme !== "light" && scheme !== "dark")
          throw new Error("Use scheme light or scheme dark.");
        return ["set", "media", scheme];
      }),
      offline: command("offline <on|off>", 1, ([state]) => {
        if (state !== "on" && state !== "off") throw new Error("Use offline on or offline off.");
        return ["set", "offline", state];
      }),
      record: command("record <path|stop>", 1, async ([path]) => {
        if (path === "stop") return ["record", "stop"];
        const output = resolve(path);
        await mkdir(dirname(output), { recursive: true });
        return ["record", "start", output];
      }),
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
      "email-link": command(
        "email-link <email> <verify_email|reset_password>",
        2,
        ([email, kind]) => {
          if (kind !== "verify_email" && kind !== "reset_password") {
            throw new Error("Use email-link <email> <verify_email|reset_password>.");
          }
          const query = `"?email=" + encodeURIComponent(${JSON.stringify(email)}) + "&kind=${kind}"`;
          return [
            "eval",
            `window.__tastikLastEmail?.(${JSON.stringify(email)}, "${kind}") ?? fetch("/__verify/email" + ${query}).then((answer) => answer.json())`,
          ];
        },
      ),
      "authenticator-code": command("authenticator-code", 0, () => [
        "eval",
        `fetch("/__verify/authenticator-code").then((answer) => answer.ok ? answer.json() : "Start with --server to read a code, or use 123456 with the local client.")`,
      ]),
      "backup-code": command("backup-code", 0, () => [
        "eval",
        `fetch("/__verify/backup-code").then((answer) => answer.ok ? answer.json() : "Start with --server to read a backup code, or use local-backup-1 with the local client.")`,
      ]),
      subscription: {
        usage: "subscription <on|off|unreachable> | subscription <app-store|web> <email>",
        run: async (args: string[], id: string) => {
          const [mode, email] = args;
          const everyone = ["on", "off", "unreachable"].includes(mode ?? "") && args.length === 1;
          const store = ["app-store", "web"].includes(mode ?? "") && args.length === 2;
          if (!everyone && !store)
            throw new Error(
              "Use subscription <on|off|unreachable>, or subscription <app-store|web> <email>.",
            );
          const run = await readRun(id);
          if (!run) throw new Error(`Run start --run ${id} before switching the subscription.`);
          const answer = await fetch(new URL("/__verify/subscription", run.url), {
            method: "POST",
            body: JSON.stringify({ mode, email }),
          });
          if (!answer.headers.get("content-type")?.includes("json"))
            throw new Error("Start with --server to switch the subscription.");
          const result = (await answer.json()) as { error?: string };
          if (result.error) throw new Error(result.error);
          return result;
        },
      },
      drag: {
        usage: "drag <card> <column>",
        run: async (args: string[], id: string) => {
          const [card, column] = args;
          if (args.length !== 2 || card === undefined || column === undefined)
            throw new Error("Use drag <card> <column>.");
          const run = await readRun(id);
          if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
          const drive = (command: string[]) => browser.drive(run.directory, command);
          const points = JSON.parse(
            await drive([
              "eval",
              `(() => {
                const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
                  .find((element) => element.querySelector("span")?.textContent === ${JSON.stringify(card)});
                const column = document.querySelector('[data-slot="board-column"][data-column=${JSON.stringify(column)}]');
                if (!card || !column) return JSON.stringify(null);
                card.scrollIntoView({ block: "center" });
                const from = card.getBoundingClientRect();
                const to = column.getBoundingClientRect();
                return JSON.stringify({ x: from.x + from.width / 2, y: from.y + from.height / 2,
                  tx: to.x + to.width / 2, ty: to.y + to.height - 12 });
              })()`,
            ]),
          ) as string;
          const at = JSON.parse(points) as { x: number; y: number; tx: number; ty: number } | null;
          if (at === null) throw new Error(`No card ${card} or column ${column} on the page.`);
          await drive(["mouse", "move", String(at.x), String(at.y)]);
          await drive(["mouse", "down"]);
          await drive([
            "mouse",
            "move",
            String(at.tx),
            String(at.ty),
            "--steps",
            "24",
            "--duration",
            "900",
          ]);
          await drive(["mouse", "up"]);
          return `Dragged ${card} to ${column}.`;
        },
      },
      "drag-row": {
        usage: "drag-row <item> <onto>",
        run: async (args: string[], id: string) => {
          const [item, onto] = args;
          if (args.length !== 2 || item === undefined || onto === undefined)
            throw new Error("Use drag-row <item> <onto>.");
          const run = await readRun(id);
          if (!run) throw new Error(`Run start --run ${id} before driving the browser.`);
          const drive = (command: string[]) => browser.drive(run.directory, command);
          const points = JSON.parse(
            await drive([
              "eval",
              `(() => {
                const row = (name) => Array.from(document.querySelectorAll('[data-slot="reorder-list-item"]'))
                  .find((element) => element.querySelector("button > span")?.textContent === name);
                const from = row(${JSON.stringify(item)})?.querySelector('[data-slot="reorder-list-handle"]');
                const to = row(${JSON.stringify(onto)});
                if (!from || !to) return JSON.stringify(null);
                from.scrollIntoView({ block: "center" });
                const start = from.getBoundingClientRect();
                const end = to.getBoundingClientRect();
                return JSON.stringify({ x: start.x + start.width / 2, y: start.y + start.height / 2,
                  tx: end.x + end.width / 2, ty: end.y + end.height / 4 });
              })()`,
            ]),
          ) as string;
          const at = JSON.parse(points) as { x: number; y: number; tx: number; ty: number } | null;
          if (at === null) throw new Error(`No reorderable row ${item} or ${onto} on the page.`);
          await drive(["mouse", "move", String(at.x), String(at.y)]);
          await drive(["mouse", "down"]);
          await drive([
            "mouse",
            "move",
            String(at.tx),
            String(at.ty),
            "--steps",
            "24",
            "--duration",
            "900",
          ]);
          await drive(["mouse", "up"]);
          return `Dragged ${item} onto ${onto}.`;
        },
      },
      card: browser.command(readRun, "card <name>", 1, ([name]) => [
        "eval",
        `(() => {
          const card = Array.from(document.querySelectorAll('[data-slot="board-card"]'))
            .find((element) => element.querySelector("span")?.textContent === ${JSON.stringify(name)});
          card?.focus();
          return document.activeElement?.querySelector("span")?.textContent ?? null;
        })()`,
      ]),
      board: browser.command(readRun, "board", 0, () => [
        "eval",
        `Object.fromEntries(Array.from(document.querySelectorAll('[data-slot="board-column"]'),
          (column) => [column.dataset.column, Array.from(column.querySelectorAll('[data-slot="board-card"]'),
            (card) => card.querySelector("span")?.textContent)]))`,
      ]),
      "ai-answer": command("ai-answer <json>", 1, ([json]) => {
        JSON.parse(json ?? "");
        return [
          "eval",
          `window.__tastikAi ? (window.__tastikAi(${json}), "The model's next answer is queued.") : "Only the local client takes model answers; start without --server."`,
        ];
      }),
      speech: command("speech <transcript>", 1, ([transcript]) => [
        "eval",
        `window.__tastik?.nextSpeech ? (window.__tastik.nextSpeech({ transcript: ${JSON.stringify(transcript)} }), "Dictation hears the transcript next.") : "Only the local integrations script dictation."`,
      ]),
      "speech-error": command("speech-error <permission_denied|no_speech|failed>", 1, ([error]) => {
        if (error !== "permission_denied" && error !== "no_speech" && error !== "failed")
          throw new Error("Use speech-error <permission_denied|no_speech|failed>.");
        return [
          "eval",
          `window.__tastik?.nextSpeech ? (window.__tastik.nextSpeech({ error: "${error}" }), "Dictation fails next.") : "Only the local integrations script dictation."`,
        ];
      }),
      throw: command("throw <message>", 1, ([message]) => [
        "eval",
        `(setTimeout(() => { throw new Error(${JSON.stringify(message)}); }), "thrown")`,
      ]),
    };
  }
}

const args = process.argv.slice(2);
const withServer = args.includes("--server");
if (withServer && args[0] !== "start") {
  console.error("Use --server only with start.");
  process.exitCode = 1;
} else {
  process.exitCode = await new VerifyTastikWeb(withServer).run(
    args.filter((arg) => arg !== "--server"),
  );
}
