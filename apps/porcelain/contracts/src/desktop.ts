import type { LocalDaemonMode, localDaemonProblems, MachineChoice } from "./values.pure.ts";

export type LocalDaemonProblem = (typeof localDaemonProblems)[number];

export interface LocalDaemon {
  readonly mode: LocalDaemonMode;
  readonly state: "stopped" | "starting" | "running" | "failed";
  readonly address: string | null;
  readonly problem?: LocalDaemonProblem;
  readonly detail?: string;
}

export interface DesktopConnection {
  readonly using: MachineChoice | null;
  readonly address: string | null;
  readonly remote: string | null;
}

export type ConnectAnswer = "connected" | "refused" | "unreachable";

export type TitleBar = "inset" | "system";

export interface DesktopBridge {
  readonly windowKey: () => Promise<string>;
  readonly connection: () => Promise<DesktopConnection>;
  readonly connect: (machine: { address: string; token: string }) => Promise<ConnectAnswer>;
  readonly openAccount: () => Promise<void>;
  readonly use: (choice: Exclude<MachineChoice, "account">) => Promise<void>;
  readonly disconnect: () => Promise<void>;
  readonly localDaemon: () => Promise<LocalDaemon>;
  readonly runLocalDaemon: (mode: LocalDaemonMode) => Promise<LocalDaemon>;
}
