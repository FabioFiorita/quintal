import type { LocalDaemonMode, localDaemonProblems } from "./values.pure.ts";

export type LocalDaemonProblem = (typeof localDaemonProblems)[number];

export interface LocalDaemon {
  readonly mode: LocalDaemonMode;
  readonly state: "stopped" | "starting" | "running" | "failed";
  readonly linkedTo: string | null;
  readonly problem?: LocalDaemonProblem;
  readonly detail?: string;
}

export type LinkStart =
  | { readonly code: string }
  | { readonly problem: "no_cloudflared" | "not_started" };

export type TitleBar = "inset" | "system";

export interface DesktopBridge {
  readonly localDaemon: () => Promise<LocalDaemon>;
  readonly runLocalDaemon: (mode: LocalDaemonMode) => Promise<LocalDaemon>;
  readonly linkComputer: () => Promise<LinkStart>;
}
