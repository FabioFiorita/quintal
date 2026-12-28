import type {
  AgentTarget,
  Claim,
  DaemonErrorCode,
  Evidence,
  SupportKind,
} from "@porcelain/contracts";
import type { Translate, TranslationKey } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { refusal } from "../product.ts";

export const statusWords: Record<Claim["status"], TranslationKey> = {
  proven: "claim.proven",
  doubt: "claim.doubt",
  stale: "claim.stale",
  unchecked: "claim.notChecked",
};

export const agentNames: Record<AgentTarget["kind"], string | undefined> = {
  t3: "T3 Code",
  codex: "Codex",
  cli: "Porcelain CLI",
  copy: undefined,
};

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
    doubts: (number: number) =>
      number === 1 ? t("count.doubts.one") : t("count.doubts.many", { number: format(number) }),
    marks: (kind: "stale" | Evidence["kind"], number: number) =>
      t(`mark.${kind}.${number === 1 ? "one" : "many"}`, { number: format(number) }),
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
    lostTests: (number: number) =>
      number === 1
        ? t("count.lostTests.one")
        : t("count.lostTests.many", { number: format(number) }),
    supporting: (number: number) =>
      number === 1
        ? t("count.supporting.one")
        : t("count.supporting.many", { number: format(number) }),
    similar: (number: number) => t("changes.group.similar", { number: format(number) }),
    decisions: (number: number) =>
      number === 1
        ? t("count.decisions.one")
        : t("count.decisions.many", { number: format(number) }),
    uncommitted: (number: number) =>
      number === 1
        ? t("count.uncommitted.one")
        : t("count.uncommitted.many", { number: format(number) }),
    commit: (number: number) =>
      number === 1 ? t("count.commit.one") : t("count.commit.many", { number: format(number) }),
    discard: (number: number) =>
      number === 1 ? t("count.discard.one") : t("count.discard.many", { number: format(number) }),
    unmodified: (number: number) =>
      number === 1
        ? t("count.unmodified.one")
        : t("count.unmodified.many", { number: format(number) }),
  };
}

export function dateWords(locale: Locale) {
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return {
    day: (at: string) => day.format(new Date(at)),
    moment: (at: string) => moment.format(new Date(at)),
  };
}

const refusals: Partial<Record<DaemonErrorCode, TranslationKey>> = {
  already_exists: "failure.alreadyExists",
  binary_file: "failure.binary",
  cloud_unavailable: "failure.cloud",
  file_changed: "failure.fileChanged",
  file_too_large: "failure.tooLarge",
  forbidden_path: "failure.forbiddenPath",
  git_failed: "failure.git",
  local_only_project: "failure.localOnly",
  missing_ref: "failure.missingRef",
  no_worktree: "failure.noWorktree",
  not_a_repository: "failure.notRepository",
  not_connected: "failure.notConnected",
  not_found: "failure.notFound",
  nothing_to_send: "failure.nothingToSend",
  wrong_branch: "failure.wrongBranch",
};

export function failureWords(error: unknown): { word: TranslationKey; detail?: string } {
  const refused = refusal(error);
  return {
    word: (refused && refusals[refused.error]) ?? "failure.unknown",
    ...(refused?.detail ? { detail: refused.detail } : {}),
  };
}
