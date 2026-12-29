import type { AgentTarget, DaemonErrorCode, Evidence, SupportKind } from "@porcelain/contracts";
import type { Translate, TranslationKey } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { refusal } from "../product.ts";

const agentNames: Record<AgentTarget["kind"], string | undefined> = {
  t3: "T3 Code",
  codex: "Codex",
  cli: "Porcelain CLI",
  copy: undefined,
};

const cliAgentNames = { claude: "Claude Code", orca: "Orca" } as const;

export const agentName = ({ kind, runsIn }: AgentTarget) =>
  runsIn ? cliAgentNames[runsIn] : agentNames[kind];

export function countWords({ t, locale }: { t: Translate; locale: Locale }) {
  const format = (number: number) => number.toLocaleString(locale);
  return {
    format,
    notChecked: (number: number) =>
      number === 1
        ? t("count.notChecked.one")
        : t("count.notChecked.many", { number: format(number) }),
    check: (number: number) =>
      number === 1 ? t("claims.check.one") : t("claims.check.many", { number: format(number) }),
    marks: (kind: "doubt" | "stale" | "claims" | Evidence["kind"], number: number) =>
      t(`mark.${kind}.${number === 1 ? "one" : "many"}`, { number: format(number) }),
    unnoticedBreaks: (number: number, total: number) =>
      total === 1
        ? t("breaks.unnoticed.one")
        : t("breaks.unnoticed.many", { number: format(number), total: format(total) }),
    noticedBreaks: (number: number) =>
      number === 1 ? t("breaks.noticed.one") : t("breaks.noticed.many", { number: format(number) }),
    comments: (kind: "asked" | "answered" | "new" | "unsent" | "open", number: number) =>
      t(`count.comments.${kind}.${number === 1 ? "one" : "many"}`, { number: format(number) }),
    claimsWithoutAnswer: (number: number) =>
      number === 1 ? t("approve.claims.one") : t("approve.claims.many", { number: format(number) }),
    goesWithApproval: (kind: "comments" | "decisions", number: number) =>
      t(`approve.with.${kind}.${number === 1 ? "one" : "many"}`, { number: format(number) }),
    needYou: (number: number) =>
      number === 1 ? t("count.needYou.one") : t("count.needYou.many", { number: format(number) }),
    files: (number: number) =>
      number === 1 ? t("count.files.one") : t("count.files.many", { number: format(number) }),
    codeFiles: (number: number) =>
      number === 1
        ? t("count.codeFiles.one")
        : t("count.codeFiles.many", { number: format(number) }),
    changesReviewed: (done: number, total: number) =>
      total === 1
        ? t("review.progress.one", { done: format(done) })
        : t("review.progress.many", { done: format(done), total: format(total) }),
    left: (number: number) =>
      number === 1 ? t("count.left.one") : t("count.left.many", { number: format(number) }),
    leftHere: (number: number) =>
      number === 1 ? t("changes.left.one") : t("changes.left.many", { number: format(number) }),
    support: (kind: SupportKind | null, number: number) =>
      t(`support.${kind ?? "other"}.${number === 1 ? "one" : "many"}`, { number: format(number) }),
    returned: (number: number) =>
      number === 1 ? t("count.returned.one") : t("count.returned.many", { number: format(number) }),
    removedTests: (number: number) =>
      number === 1
        ? t("count.removedTests.one")
        : t("count.removedTests.many", { number: format(number) }),
    supporting: (number: number) =>
      number === 1
        ? t("count.supporting.one")
        : t("count.supporting.many", { number: format(number) }),
    moved: (number: number) =>
      number === 1 ? t("count.moved.one") : t("count.moved.many", { number: format(number) }),
    others: (number: number) => t("changes.group.others", { number: format(number) }),
    similar: (number: number) => t("changes.group.similar", { number: format(number) }),
    decisions: (number: number) =>
      number === 1
        ? t("count.decisions.one")
        : t("count.decisions.many", { number: format(number) }),
    unmodified: (number: number) =>
      number === 1
        ? t("count.unmodified.one")
        : t("count.unmodified.many", { number: format(number) }),
  };
}

export function dateWords(locale: Locale) {
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return {
    day: (at: string) => day.format(new Date(at)),
    moment: (at: string) => {
      const date = new Date(at);
      const isToday = date.toDateString() === new Date().toDateString();
      return (isToday ? time : moment).format(date);
    },
  };
}

const refusals: Partial<Record<DaemonErrorCode, TranslationKey>> = {
  account_unreachable: "failure.accountUnreachable",
  binary_file: "failure.binary",
  change_moved: "failure.changeMoved",
  file_changed: "failure.fileChanged",
  file_too_large: "failure.tooLarge",
  forbidden_path: "failure.forbiddenPath",
  git_failed: "failure.git",
  missing_ref: "failure.missingRef",
  no_worktree: "failure.noWorktree",
  not_connected: "failure.notConnected",
  not_found: "failure.notFound",
  nothing_to_send: "failure.nothingToSend",
  wrong_branch: "failure.wrongBranch",
};

export function failureWords(error: unknown): { word: TranslationKey; detail?: string } {
  const refused = refusal(error);
  return {
    word:
      (refused && refusals[refused.error]) ??
      (error instanceof TypeError ? "unreachable.title" : "failure.unknown"),
    ...(refused?.detail ? { detail: refused.detail } : {}),
  };
}
