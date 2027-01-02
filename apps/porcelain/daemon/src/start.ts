import { hostname as machineName } from "node:os";
import { join } from "node:path";
import { createDaemonApp } from "./app.ts";
import {
  listenOptions,
  machineIdIn,
  openDataDir,
  rememberAddress,
  tokenIn,
  writeLauncher,
} from "./config.ts";
import type { DaemonContext } from "./context.ts";
import type { Tunnels } from "./features/account/cloudflared.ts";
import { thisAccount } from "./this-account.ts";
import { keepAsking } from "./actions/ask.ts";
import { keepFindingPlaces } from "./actions/find-places.ts";
import { findInstalledBuilders } from "./features/asking/builders.ts";
import { listOnGitHub } from "./features/asking/pull-requests.ts";
import { deliverToAgent } from "./features/agents/deliver.ts";
import { threadsInT3 } from "./features/agents/threads.ts";
import { askInstalledChecker } from "./checker.ts";
import { tellNews } from "./actions/tell-news.ts";
import { openFiles } from "./media/files.ts";
import { followCommits } from "./actions/look.ts";
import { keepTidy } from "./features/topics/archive.ts";
import { createHeadWatcher } from "./features/heads/head-watcher.ts";
import { lastKnownHead } from "./features/heads/head.ts";
import { askGitHub, followPullRequests } from "./features/topics/pull-request.ts";
import { finishTracked, tracked } from "./joined.ts";
import { listen } from "./listen.ts";
import { openStore } from "./store.ts";

export interface Replacements extends Partial<
  Pick<
    DaemonContext,
    | "askChecker"
    | "askPullRequest"
    | "deliver"
    | "findBuilders"
    | "listPullRequests"
    | "machine"
    | "threads"
  >
> {
  tunnels?: Tunnels;
}

const everyAddress = new Set(["0.0.0.0", "::"]);

export async function startDaemon(
  options: { host?: string; port?: string; dataDir?: string },
  { tunnels, ...replaced }: Replacements = {},
) {
  const { hostname, port } = listenOptions(options);
  const dataDir = openDataDir(options.dataDir ?? process.env.PORCELAIN_DATA_DIR);
  const token = tokenIn(dataDir);
  const now = () => new Date().toISOString();
  const store = openStore({
    file: join(dataDir, "reviews.db"),
    machineId: machineIdIn(dataDir),
    now,
    onChange: () => news.changed(),
  });
  const heads = createHeadWatcher((topicId) => tracked(store, followCommits(context, topicId)));
  const machine = replaced.machine ?? { name: machineName() };
  const app = createDaemonApp();
  const answer = (request: Request) => tracked(store, Promise.resolve(app.fetch(request, context)));
  const account = thisAccount(dataDir, {
    machine,
    now,
    tunnels,
    token,
    inside: answer,
    onLinked() {
      news.changed();
      const following = followHeads().catch((error: unknown) =>
        console.error("Couldn't read the heads", error),
      );
      void tracked(store, following);
    },
    onUnlinked: () => heads.close(),
  });
  const news = tellNews({ store, account });
  const files = openFiles({ folder: join(dataDir, "files"), store, account });
  async function followHeads() {
    for (const { id, status } of store.topics()) {
      const { worktreePath } = await lastKnownHead(context, id);
      if (status !== "closed") await heads.follow(id, worktreePath);
    }
  }
  const context: DaemonContext = {
    store,
    heads,
    askChecker: askInstalledChecker,
    askPullRequest: askGitHub,
    listPullRequests: listOnGitHub,
    findBuilders: findInstalledBuilders,
    deliver: deliverToAgent,
    threads: threadsInT3,
    command: writeLauncher(dataDir),
    token,
    now,
    ...replaced,
    machine,
    account,
    files,
    news,
  };
  const server = await listen(answer, hostname, port);
  const url = `http://${everyAddress.has(hostname) ? "127.0.0.1" : hostname}:${server.port}`;
  rememberAddress(dataDir, url);
  const stopTidying = keepTidy(context);
  const stopAskingGitHub = followPullRequests(context);
  const stopAsking = keepAsking(context);
  const stopFindingPlaces = keepFindingPlaces(context);
  await account.resume();

  let stopped: Promise<void> | undefined;
  const stop = () => (stopped ??= close());
  const onSignal = () => void stop();
  async function close() {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    const stopping = [stopTidying(), stopAskingGitHub(), stopAsking(), stopFindingPlaces()];
    server.close();
    account.close();
    await Promise.all(stopping);
    await finishTracked(store);
    heads.close();
    await news.tell();
    await news.close();
    store.close();
  }
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);
  return { url, token, dataDir, answer, stop };
}
