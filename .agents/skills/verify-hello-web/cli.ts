import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { VerifyViteWeb } from "../../../tooling/verify/vite-web.ts";
import { helloReadiness, VerifyHelloServer } from "../verify-hello-server/server.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
class VerifyHelloWeb extends VerifyViteWeb {
  constructor(client: "real" | "local", platform: "web" | "desktop") {
    super(join(root, ".verify/hello-web"), {
      source: join(root, "apps/hello/web"),
      worker: (directory) => new VerifyHelloServer(directory),
      readiness: { ...helloReadiness, path: "/api/health" },
      initScript: fileURLToPath(new URL("./browser-setup.js", import.meta.url)),
      offline: client === "local",
      env: (run, workerUrl) => ({
        HELLO_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
        HELLO_WORKER_URL: workerUrl,
        VITE_HELLO_CLIENT: client,
        VITE_HELLO_PLATFORM: platform,
        VITE_POSTHOG_KEY: "",
      }),
    });
  }

  protected override get startUsage() {
    return "start [--client real|local] [--platform web|desktop]";
  }

  protected override targetCommands() {
    const command = this.browser.command.bind(this.browser, (id) => this.readRun(id));

    return {
      ...super.targetCommands(),
      inspect: command("inspect", 0, () => [
        "eval",
        `(() => {
          const submit = document.querySelector('form button[type="submit"]');
          const size = submit?.getBoundingClientRect();
          const name = document.querySelector('form input[name="name"]');
          const description = name?.getAttribute("aria-describedby");
          const item = document.querySelector("main li");
          const range = document.createRange();
          if (item) range.selectNodeContents(item);
          return {
            viewportWidth: innerWidth,
            pageWidth: document.documentElement.scrollWidth,
            submitButton: size && { width: size.width, height: size.height, disabled: submit.disabled },
            nameField: name && {
              invalid: name.getAttribute("aria-invalid") === "true",
              description: description ? document.getElementById(description)?.textContent : null,
            },
            firstGreetingLines: range.getClientRects().length,
          };
        })()`,
      ]),
      analytics: command("analytics", 0, () => [
        "eval",
        '(() => { if (!window.__helloAnalytics) throw new Error("Open the app with local analytics first."); return window.__helloAnalytics(); })()',
      ]),
      "release-export": command("release-export", 0, () => [
        "eval",
        'dispatchEvent(new Event("hello:release-export"))',
      ]),
      release: command("release", 0, () => [
        "eval",
        "(() => { const release = window.__releaseHelloRequest; if (!release) throw new Error('No held greetings request.'); delete window.__releaseHelloRequest; release(); return true; })()",
      ]),
    };
  }
}

function startOption(args: string[], name: string, fallback: string) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  if (args[0] !== "start") return undefined;
  const [, value] = args.splice(index, 2);
  return value;
}

export async function runHelloWeb(argv: string[]) {
  const args = [...argv];
  const client = startOption(args, "--client", "real");
  const platform = startOption(args, "--platform", "web");
  if ((client !== "real" && client !== "local") || (platform !== "web" && platform !== "desktop")) {
    console.error("Use start [--client real|local] [--platform web|desktop].");
    return 1;
  }
  return new VerifyHelloWeb(client, platform).run(args);
}

if (import.meta.main) {
  process.exitCode = await runHelloWeb(process.argv.slice(2));
}
