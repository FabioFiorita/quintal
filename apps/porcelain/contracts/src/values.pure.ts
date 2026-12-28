export const protocolVersion = 1;

export const desktopOrigin = "porcelain-v2://app";

export const syncModes = ["local_only", "synced"] as const;
export type SyncMode = (typeof syncModes)[number];

export const topicStatuses = ["open", "approved", "changes_requested", "closed"] as const;
export const agentKinds = ["t3", "codex", "cli", "copy"] as const;
export const cliAgents = ["claude", "orca"] as const;
export const explainerKinds = ["explainer", "walkthrough"] as const;
export const explainerWriters = ["builder", "reader"] as const;
export const claimStatuses = ["proven", "doubt", "stale", "unchecked"] as const;
export type ClaimStatus = (typeof claimStatuses)[number];
export const decisionChoices = ["approve", "reject", "comment"] as const;
export const evidenceKinds = ["video", "picture", "metric"] as const;
export const mediaSides = ["before", "after"] as const;
export type MediaSide = (typeof mediaSides)[number];
export const lineSides = ["before", "after"] as const;
export const commentWriters = ["person", "agent"] as const;
export const fileStatuses = ["added", "modified", "deleted", "renamed", "untracked"] as const;
export const supportKinds = ["tests", "docs", "agents", "setup", "generated"] as const;
export type SupportKind = (typeof supportKinds)[number];
export const moveProofs = ["same", "imports"] as const;
export type MoveProof = (typeof moveProofs)[number];
export const changeScopes = ["topic", "working"] as const;
export const filePlaces = ["pinned", "hidden", "plain"] as const;
export const suggestedPlaces = ["pinned", "hidden"] as const;
export const fileChoosers = ["person", "agent"] as const;
export const historyModes = ["how", "why"] as const;
export const checkers = ["claude", "codex"] as const;
export const checkerProblems = ["checker_unavailable", "checker_timed_out"] as const;
export const deliveryStatuses = ["delivered", "queued", "copy_only", "failed"] as const;
export const deliveryProblems = ["needs_approval"] as const;
export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];
export const languages = ["en", "pt-BR"] as const;

export const daemonErrorCodes = [
  "invalid_input",
  "not_connected",
  "not_found",
  "already_exists",
  "not_a_repository",
  "missing_ref",
  "missing_media",
  "forbidden_path",
  "binary_file",
  "file_too_large",
  "file_changed",
  "no_worktree",
  "wrong_branch",
  "nothing_to_send",
  "git_failed",
  "local_only_project",
  "cloud_unavailable",
] as const;

export const cloudErrorCodes = [
  "invalid_input",
  "local_only_project",
  "not_signed_in",
  "too_many_changes",
] as const;

export const localDaemonModes = ["off", "open", "always"] as const;
export type LocalDaemonMode = (typeof localDaemonModes)[number];
export const localDaemonProblems = [
  "already_running",
  "not_installed",
  "not_started",
  "not_stopped",
] as const;
