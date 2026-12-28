import type { AgentTarget, Claim, DaemonErrorCode } from "@porcelain/contracts";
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

export const countOf = (claims: readonly Claim[], status: Claim["status"]) =>
  claims.filter((claim) => claim.status === status).length;

export function countWords({ t, locale }: { t: Translate; locale: Locale }) {
  const format = (number: number) => number.toLocaleString(locale);
  return {
    format,
    notChecked: (number: number) =>
      number === 1
        ? t("count.notChecked.one")
        : t("count.notChecked.many", { number: format(number) }),
    doubts: (number: number) =>
      number === 1 ? t("count.doubts.one") : t("count.doubts.many", { number: format(number) }),
    stale: (number: number) =>
      number === 1 ? t("count.stale.one") : t("count.stale.many", { number: format(number) }),
    files: (number: number) =>
      number === 1 ? t("count.files.one") : t("count.files.many", { number: format(number) }),
    left: (number: number) =>
      number === 1 ? t("count.left.one") : t("count.left.many", { number: format(number) }),
    leftHere: (number: number) => t("changes.left", { number: format(number) }),
    supportingHidden: (number: number) =>
      number === 1
        ? t("count.supporting.hidden.one")
        : t("count.supporting.hidden.many", { number: format(number) }),
    supportingShown: (number: number) =>
      number === 1
        ? t("count.supporting.shown.one")
        : t("count.supporting.shown.many", { number: format(number) }),
    similar: (number: number) => t("changes.group.similar", { number: format(number) }),
    decisions: (number: number) =>
      number === 1
        ? t("count.decisions.one")
        : t("count.decisions.many", { number: format(number) }),
    outdated: (number: number) =>
      number === 1 ? t("count.outdated.one") : t("count.outdated.many", { number: format(number) }),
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
