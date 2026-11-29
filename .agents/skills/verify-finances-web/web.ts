import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Readiness } from "../../../tooling/verify/http.ts";
import { VerifyViteWeb } from "../../../tooling/verify/vite-web.ts";
import { VerifyWranglerWorker } from "../../../tooling/verify/wrangler-worker.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const finances = join(root, "apps/finances");
const accounts: Readiness = {
  path: "/api/accounts",
  check: async (response) => {
    const data = (await response.json()) as { accounts?: unknown };
    return Array.isArray(data.accounts) && data.accounts.length > 0;
  },
};

class VerifyFinancesWeb extends VerifyViteWeb {
  constructor() {
    super(join(root, ".verify/finances-web"), {
      source: join(finances, "web"),
      worker: (directory) =>
        new VerifyWranglerWorker(directory, join(finances, "server"), accounts),
      readiness: accounts,
      env: (run, workerUrl) => ({
        FINANCES_WEB_CACHE_DIR: join(run.directory, "vite-cache"),
        FINANCES_API_ORIGIN: workerUrl,
      }),
    });
  }

  protected override targetCommands() {
    const command = this.browser.command.bind(this.browser, (id) => this.readRun(id));
    return {
      ...super.targetCommands(),
      "select-account": command("select-account <name>", 1, ([name]) => [
        "select",
        "#review-account",
        name,
        "--by",
        "label",
      ]),
      inspect: command("inspect", 0, () => [
        "eval",
        "({ viewportWidth: innerWidth, pageWidth: document.documentElement.scrollWidth })",
      ]),
    };
  }
}

export function runFinancesWeb(args: string[]) {
  return new VerifyFinancesWeb().run(args);
}
