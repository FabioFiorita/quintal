import type { Account } from "./features/account/account.ts";
import type { AskChecker } from "./checker.ts";
import type { Deliver } from "./features/agents/deliver.ts";
import type { Threads } from "./features/agents/threads.ts";
import type { FindBuilders } from "./features/asking/builders.ts";
import type { ListPullRequests } from "./features/asking/pull-requests.ts";
import type { NewsTeller } from "./actions/tell-news.ts";
import type { Files } from "./media/files.ts";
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
  deliver: Deliver;
  threads: Threads;
  command: string;
  token: string;
  machine: { name: string };
  account: Account;
  files: Files;
  news: Pick<NewsTeller, "tell">;
  now: () => string;
}

export interface DaemonEnv {
  Bindings: DaemonContext;
}
