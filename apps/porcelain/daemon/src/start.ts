import { hostname as machineName } from "node:os";
import { createDaemonApp } from "./app.ts";
import { findClaudeAccounts } from "./claude-accounts.ts";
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
import { findInstalledBuilders } from "./features/asking/builders.ts";
import { listOnGitHub } from "./features/asking/pull-requests.ts";
import { deliverToAgent } from "./features/agents/deliver.ts";
import { askInstalledChecker } from "./features/claims/checker.ts";
import { keepWithAccount } from "./features/kept/kept.ts";
import { followCommits } from "./features/repository/look.ts";
import { keepTidy } from "./features/topics/archive.ts";
import { createHeadWatcher } from "./features/heads/head-watcher.ts";
import { lastKnownHead } from "./features/heads/head.ts";
import { askGitHub, followPullRequests } from "./features/topics/pull-request.ts";
import { listedTopic } from "./features/topics/topics.ts";
import { listen } from "./listen.ts";
import { openStore } from "./store.ts";

export interface Replacements extends Partial<
  Pick<
    DaemonContext,
    | "askChecker"
    | "askPullRequest"
    | "deliver"
    | "findBuilders"
    | "findClaudeAccounts"
    | "listPullRequests"
    | "machine"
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
    machineId: machineIdIn(dataDir),
    now,
    onChange: () => kept.sendSoon(),
  });
  const heads = createHeadWatcher((topicId) => followCommits(context, topicId));
  const machine = replaced.machine ?? { name: machineName() };
  const app = createDaemonApp();
  const answer = async (request: Request) => app.fetch(request, context);
  const account = thisAccount(dataDir, {
    machine,
    now,
    tunnels,
    token,
    inside: answer,
    onLinked: () => kept.start(),
    onUnlinked: () => {
      heads.close();
      kept.forget();
    },
  });
  const kept = keepWithAccount({
    store,
    account,
    listed: (topicId) => listedTopic(context, topicId),
    async onLoaded() {
      for (const { id, status } of store.topics()) {
        const { worktreePath } = await lastKnownHead(context, id);
        if (status !== "closed") await heads.follow(id, worktreePath);
      }
    },
  });
  const context: DaemonContext = {
    store,
    heads,
    askChecker: askInstalledChecker,
    askPullRequest: askGitHub,
    listPullRequests: listOnGitHub,
    findBuilders: findInstalledBuilders,
    findClaudeAccounts,
    deliver: deliverToAgent,
    command: writeLauncher(dataDir),
    token,
    now,
    ...replaced,
    machine,
    account,
    kept,
  };
  const server = await listen(answer, hostname, port);
  const url = `http://${everyAddress.has(hostname) ? "127.0.0.1" : hostname}:${server.port}`;
  rememberAddress(dataDir, url);
  const stopTidying = keepTidy(context);
  const stopAskingGitHub = followPullRequests(context);
  const stopAsking = keepAsking(context);
  await account.resume();

  let stopped: Promise<void> | undefined;
  const stop = () => (stopped ??= close());
  const onSignal = () => void stop();
  async function close() {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    stopTidying();
    stopAskingGitHub();
    stopAsking();
    heads.close();
    await kept.send();
    account.close();
    kept.close();
    server.close();
  }
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);
  return { url, token, dataDir, answer, stop };
}
