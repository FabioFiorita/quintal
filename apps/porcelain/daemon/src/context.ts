import type { AskChecker } from "./features/claims/checker.ts";
import type { Deliver } from "./features/agents/deliver.ts";
import type { EventHub } from "./features/live/events.ts";
import type { HeadWatcher } from "./features/topics/head-watcher.ts";
import type { Cloud } from "./features/sync/cloud.ts";
import type { Store } from "./store.ts";

export interface DaemonContext {
  store: Store;
  events: EventHub;
  heads: HeadWatcher;
  askChecker: AskChecker;
  deliver: Deliver;
  command: string;
  cloud: Cloud | null;
  token: string;
  mediaDir: string;
  machine: { name: string; home: string };
  now: () => string;
}

export interface DaemonEnv {
  Bindings: DaemonContext;
}
