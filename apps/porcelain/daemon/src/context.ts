import type { Account } from "./features/account/account.ts";
import type { AskChecker } from "./features/claims/checker.ts";
import type { Deliver } from "./features/agents/deliver.ts";
import type { EventHub } from "./features/live/events.ts";
import type { HeadWatcher } from "./features/topics/head-watcher.ts";
import type { AskPullRequest } from "./features/topics/pull-request.ts";
import type { Store } from "./store.ts";

export interface DaemonContext {
  store: Store;
  events: EventHub;
  heads: HeadWatcher;
  askChecker: AskChecker;
  askPullRequest: AskPullRequest;
  deliver: Deliver;
  command: string;
  token: string;
  mediaDir: string;
  machine: { name: string };
  account: Account;
  now: () => string;
}

export interface DaemonEnv {
  Bindings: DaemonContext;
}
