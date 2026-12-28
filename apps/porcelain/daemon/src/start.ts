import { homedir, hostname as machineName } from "node:os";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { createDaemonApp } from "./app.ts";
import {
  cliCommand,
  cloudOptions,
  listenOptions,
  openDataDir,
  rememberAddress,
  tokenIn,
  webAppFolder,
} from "./config.ts";
import type { DaemonContext } from "./context.ts";
import { deliverToAgent } from "./features/agents/deliver.ts";
import { askInstalledChecker } from "./features/claims/checker.ts";
import { keepShown } from "./features/media/keep.ts";
import { createEventHub } from "./features/live/events.ts";
import { createCloud } from "./features/sync/cloud.ts";
import { createHeadWatcher } from "./features/topics/head-watcher.ts";
import { lastKnownHead } from "./features/topics/head.ts";
import { webPage } from "./features/web/web-page.ts";
import { openStore } from "./store.ts";

export interface Replacements extends Partial<
  Pick<DaemonContext, "askChecker" | "deliver" | "machine">
> {
  page?: (request: Request) => Promise<Response | undefined>;
}

const everyAddress = new Set(["0.0.0.0", "::"]);

export async function startDaemon(
  options: { host?: string; port?: string; dataDir?: string },
  { page, ...replaced }: Replacements = {},
) {
  const { hostname, port } = listenOptions(options);
  const dataDir = openDataDir(options.dataDir ?? process.env.PORCELAIN_DATA_DIR);
  const token = tokenIn(dataDir);
  const now = () => new Date().toISOString();
  const events = createEventHub();
  const store = openStore(join(dataDir, "porcelain.db"), { now, publish: events.publish });
  const heads = createHeadWatcher((topicId) => lastKnownHead(context, topicId));
  const cloud = cloudOptions();
  const context: DaemonContext = {
    store,
    events,
    heads,
    askChecker: askInstalledChecker,
    deliver: deliverToAgent,
    command: cliCommand(dataDir),
    cloud: cloud && createCloud(cloud),
    token,
    mediaDir: join(dataDir, "media"),
    now,
    machine: { name: machineName(), home: homedir() },
    ...replaced,
  };
  for (const { id } of store.topics()) await keepShown(context, id);
  const app = createDaemonApp();
  const listening = Promise.withResolvers<number>();
  const webApp = webAppFolder();
  const answer = async (request: Request) =>
    new URL(request.url).pathname.startsWith("/api/")
      ? app.fetch(request, context)
      : ((await page?.(request)) ?? webPage(request, webApp));
  const server = serve({ fetch: answer, hostname, port }, (address) =>
    listening.resolve(address.port),
  );
  server.on("error", listening.reject);
  const openPort = await listening.promise;

  const url = `http://${everyAddress.has(hostname) ? "127.0.0.1" : hostname}:${openPort}`;
  rememberAddress(dataDir, url);
  for (const { id, status } of store.topics()) {
    const { worktreePath } = await lastKnownHead(context, id);
    if (status !== "closed") await heads.follow(id, worktreePath);
  }

  function stop() {
    heads.close();
    server.close(() => store.close());
    if ("closeAllConnections" in server) server.closeAllConnections();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return { url, token, dataDir, answer, stop };
}
