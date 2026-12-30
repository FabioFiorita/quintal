import { hostname as machineName } from "node:os";
import { join } from "node:path";
import { createDaemonApp } from "./app.ts";
import {
  cliCommand,
  listenOptions,
  openDataDir,
  rememberAddress,
  tokenIn,
  webAppFolder,
} from "./config.ts";
import type { DaemonContext } from "./context.ts";
import type { Tunnels } from "./features/account/cloudflared.ts";
import { thisAccount } from "./features/account/this-account.ts";
import { deliverToAgent } from "./features/agents/deliver.ts";
import { askInstalledChecker } from "./features/claims/checker.ts";
import { keepShown } from "./features/media/keep.ts";
import { createEventHub } from "./features/live/events.ts";
import { followCommits } from "./features/repository/related.ts";
import { keepArchiving } from "./features/topics/archive.ts";
import { createHeadWatcher } from "./features/topics/head-watcher.ts";
import { lastKnownHead } from "./features/topics/head.ts";
import { askGitHub, followPullRequests } from "./features/topics/pull-request.ts";
import { webPage } from "./features/web/web-page.ts";
import { listen } from "./listen.ts";
import { openStore } from "./store.ts";

export interface Replacements extends Partial<
  Pick<DaemonContext, "askChecker" | "askPullRequest" | "deliver" | "machine">
> {
  page?: (request: Request) => Promise<Response | undefined>;
  tunnels?: Tunnels;
}

const everyAddress = new Set(["0.0.0.0", "::"]);

export async function startDaemon(
  options: { host?: string; port?: string; dataDir?: string },
  { page, tunnels, ...replaced }: Replacements = {},
) {
  const { hostname, port } = listenOptions(options);
  const dataDir = openDataDir(options.dataDir ?? process.env.PORCELAIN_DATA_DIR);
  const token = tokenIn(dataDir);
  const now = () => new Date().toISOString();
  const events = createEventHub();
  const store = openStore(join(dataDir, "porcelain.db"), { now, publish: events.publish });
  const heads = createHeadWatcher((topicId) => followCommits(context, topicId));
  const machine = replaced.machine ?? { name: machineName() };
  const app = createDaemonApp();
  const webApp = webAppFolder();
  const inside = (request: Request) => app.fetch(request, context);
  const account = thisAccount(dataDir, { machine, now }, tunnels, () => ({
    daemon: context,
    inside,
    page: (request) => webPage(request, webApp),
  }));
  const context: DaemonContext = {
    store,
    events,
    heads,
    askChecker: askInstalledChecker,
    askPullRequest: askGitHub,
    deliver: deliverToAgent,
    command: cliCommand(dataDir),
    token,
    mediaDir: join(dataDir, "media"),
    now,
    ...replaced,
    machine,
    account,
  };
  for (const { id } of store.topics()) await keepShown(context, id);
  const answer = async (request: Request) =>
    new URL(request.url).pathname.startsWith("/api/")
      ? inside(request)
      : ((await page?.(request)) ?? webPage(request, webApp));
  const server = await listen(answer, hostname, port);
  const url = `http://${everyAddress.has(hostname) ? "127.0.0.1" : hostname}:${server.port}`;
  rememberAddress(dataDir, url);
  for (const { id, status } of store.topics()) {
    const { worktreePath } = await lastKnownHead(context, id);
    if (status !== "closed") await heads.follow(id, worktreePath);
  }

  const stopArchiving = keepArchiving(context);
  const stopAskingGitHub = followPullRequests(context);
  await account.resume();

  function stop() {
    stopArchiving();
    stopAskingGitHub();
    account.close();
    heads.close();
    server.close(() => store.close());
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return { url, token, dataDir, answer, stop };
}
