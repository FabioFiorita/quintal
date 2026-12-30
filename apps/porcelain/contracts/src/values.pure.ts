export const protocolVersion = 1;

export const desktopOrigin = "porcelain-v2://app";
export const accountServer = "https://dev.porcelain.fabiofiorita.com";

export const topicStatuses = ["open", "approved", "changes_requested", "closed"] as const;
export const pullRequestStates = ["open", "failing", "merged", "closed"] as const;
export const agentKinds = ["t3", "codex", "cli", "copy"] as const;
export const cliAgents = ["claude", "orca"] as const;
export const explainerKinds = ["explainer", "walkthrough"] as const;
export const explainerWriters = ["builder", "reader"] as const;
export const claimStatuses = ["proven", "doubt", "stale", "unchecked"] as const;
export type ClaimStatus = (typeof claimStatuses)[number];
export const decisionChoices = ["approve", "reject", "comment"] as const;
export const evidenceKinds = ["video", "picture", "metric"] as const;
export const changeSides = ["before", "after"] as const;
export type ChangeSide = (typeof changeSides)[number];
export const clipTypes = ["video/mp4", "video/quicktime", "video/webm"] as const;
export const readMoments = ["mark", "comment"] as const;
export const commentWriters = ["person", "agent"] as const;
export const fileStatuses = ["added", "modified", "deleted", "renamed", "untracked"] as const;
export const supportKinds = ["tests", "docs", "agents", "setup", "generated"] as const;
export type SupportKind = (typeof supportKinds)[number];
export const changeScopes = ["topic", "working"] as const;
export const surpriseKinds = ["wrong", "missing", "added", "removed"] as const;
export const surprisesShown = 8;
export const checkers = ["claude", "codex"] as const;
export const checkerProblems = ["checker_unavailable", "checker_timed_out"] as const;
export const deliveryStatuses = ["delivered", "queued", "copy_only", "failed"] as const;
export const deliveryProblems = ["needs_approval"] as const;
export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];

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
  "change_moved",
  "no_worktree",
  "wrong_branch",
  "nothing_to_send",
  "git_failed",
  "already_linked",
  "no_cloudflared",
  "account_unreachable",
] as const;

export const cloudErrorCodes = [
  "invalid_input",
  "not_signed_in",
  "not_linked",
  "not_found",
  "linking_closed",
  "too_many_computers",
  "too_many_changes",
  "tunnel_failed",
] as const;

export const machineChoices = ["account", "remote", "local"] as const;
export type MachineChoice = (typeof machineChoices)[number];

export const localDaemonModes = ["off", "open", "always"] as const;
export type LocalDaemonMode = (typeof localDaemonModes)[number];
export const localDaemonProblems = [
  "already_running",
  "not_installed",
  "not_started",
  "not_stopped",
] as const;
