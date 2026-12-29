import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  buildAccountPages,
  buildDesktop,
  desktopDirectory,
  packagedAppImage,
} from "../../../apps/porcelain/desktop/scripts/build.ts";
import {
  ensureElectron,
  handOverLink,
  sandboxMode,
} from "../../../apps/porcelain/desktop/testing/launch.ts";
import type { DesktopApp } from "../../../tooling/verify/desktop.ts";

const bridge = "window.porcelainDesktop";

export const porcelain: DesktopApp = {
  directory: desktopDirectory,
  scheme: "porcelain-v2",
  packaged: packagedAppImage,
  packageCommand: "pnpm --filter @porcelain/desktop package",
  features: new URL("../../../apps/porcelain/web/features.ts", import.meta.url),
  ensureElectron,
  async build(directory, server) {
    await buildDesktop(directory);
    if (server) await buildAccountPages(join(directory, "../account"));
  },
  server: new URL("./porcelain-server.ts", import.meta.url),
  sandboxMode,
  handOverLink,
  commands: (browser, readRun) => {
    const command = browser.commandFor(readRun);
    return {
      inspect: command("inspect", 0, () => [
        "eval",
        `Promise.all([${bridge}?.connection(), ${bridge}?.localDaemon()]).then(([connection, localDaemon]) => ({
          url: location.href,
          language: document.documentElement.lang,
          heading: document.querySelector("h1")?.textContent ?? null,
          connection,
          localDaemon,
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        }))`,
      ]),
      connect: command("connect <topic>", 1, async ([topic], run) => {
        const { server } = JSON.parse(
          await readFile(join(run.directory, "desktop.json"), "utf8"),
        ) as { server?: string };
        if (!server) throw new Error("Use start --server, which runs the machine to connect to.");
        const { token, topics } = (await (await fetch(`${server}/start/world`)).json()) as {
          token: string;
          topics: Record<string, string>;
        };
        if (!topics[topic]) throw new Error(`Name one of ${Object.keys(topics).join(", ")}.`);
        return [
          "eval",
          `${bridge}.connect(${JSON.stringify({ address: server, token })}).then((answer) => {
            location.assign("/topics/${topics[topic]}/review");
            return answer;
          })`,
        ];
      }),
    };
  },
};
