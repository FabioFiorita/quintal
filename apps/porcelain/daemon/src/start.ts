import { join } from "node:path";
import { serve } from "@hono/node-server";
import { createDaemonApp } from "./app.ts";
import { cloudOptions, listenOptions, openDataDir, rememberAddress, tokenIn } from "./config.ts";
import type { DaemonContext } from "./context.ts";
import { deliverToAgent } from "./features/agents/deliver.ts";
import { askInstalledChecker } from "./features/claims/checker.ts";
import { createEventHub } from "./features/live/events.ts";
import { createCloud } from "./features/sync/cloud.ts";
import { createHeadWatcher } from "./features/topics/head-watcher.ts";
import { lastKnownHead } from "./features/topics/head.ts";
import { openStore } from "./store.ts";

const everyAddress = new Set(["0.0.0.0", "::"]);

export async function startDaemon(options: { host?: string; port?: string; dataDir?: string }) {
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
    cloud: cloud && createCloud(cloud),
    token,
    now,
  };
  const app = createDaemonApp();
  const listening = Promise.withResolvers<void>();
  const server = serve({ fetch: (request) => app.fetch(request, context), hostname, port }, () =>
    listening.resolve(),
  );
  server.on("error", listening.reject);
  await listening.promise;

  const url = `http://${everyAddress.has(hostname) ? "127.0.0.1" : hostname}:${port}`;
  rememberAddress(dataDir, url);
  for (const { id, status, worktreePath } of store.topics()) {
    if (status === "closed") continue;
    await heads.follow(id, worktreePath);
    await lastKnownHead(context, id);
  }

  function stop() {
    heads.close();
    server.close(() => store.close());
    if ("closeAllConnections" in server) server.closeAllConnections();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return { url, token, dataDir };
}
