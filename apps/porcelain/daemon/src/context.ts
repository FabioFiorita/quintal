import type { FindClaudeAccounts } from "./claude-accounts.ts";
import type { Account } from "./features/account/account.ts";
import type { AskChecker } from "./features/claims/checker.ts";
import type { Deliver } from "./features/agents/deliver.ts";
import type { FindBuilders } from "./features/asking/builders.ts";
import type { ListPullRequests } from "./features/asking/pull-requests.ts";
import type { Kept } from "./features/kept/kept.ts";
import type { HeadWatcher } from "./features/heads/head-watcher.ts";
import type { AskPullRequest } from "./features/topics/pull-request.ts";
import type { Store } from "./store.ts";

export interface DaemonContext {
  store: Store;
  heads: HeadWatcher;
  askChecker: AskChecker;
  askPullRequest: AskPullRequest;
  listPullRequests: ListPullRequests;
  findBuilders: FindBuilders;
  findClaudeAccounts: FindClaudeAccounts;
  deliver: Deliver;
  command: string;
  token: string;
  machine: { name: string };
  account: Account;
  kept: Pick<Kept, "ready" | "send" | "keepFile" | "removeFiles">;
  now: () => string;
}

export interface DaemonEnv {
  Bindings: DaemonContext;
}
