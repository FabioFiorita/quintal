import type { AgentTarget, Evidence, SupportKind, Topic } from "@porcelain/contracts";
import type { Translate, TranslationKey } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { refusal } from "./product.ts";

const agentNames: Record<AgentTarget["kind"], string | undefined> = {
  t3: "T3 Code",
  codex: "Codex",
  cli: "Porcelain CLI",
  copy: undefined,
};

const cliAgentNames = { claude: "Claude Code", orca: "Orca" } as const;

export const agentName = ({ kind, runsIn }: AgentTarget) =>
  runsIn ? cliAgentNames[runsIn] : agentNames[kind];

export const agentCalled = (t: Translate, { agentTarget }: Topic) =>
  agentName(agentTarget) ?? t("send.agent");

export const agentSteps = ["ask", "comment", "answer"] as const;

type Counted<Key = TranslationKey> = Key extends `${infer Words}.many` ? Words : never;

export function countWords({ t, locale }: { t: Translate; locale: Locale }) {
  const format = (number: number) => number.toLocaleString(locale);
  const counted = (words: Counted) => (number: number) =>
    t(`${words}.${number === 1 ? "one" : "many"}`, { number: format(number) });
  return {
    format,
    notChecked: counted("count.notChecked"),
    check: counted("claims.check"),
    marks: (kind: "doubt" | "stale" | "claims" | Evidence["kind"], number: number) =>
      counted(`mark.${kind}`)(number),
    comments: (kind: "asked" | "answered" | "new" | "unsent" | "open", number: number) =>
      counted(`count.comments.${kind}`)(number),
    claimsWithoutAnswer: counted("approve.claims"),
    goesWithApproval: (kind: "comments" | "decisions", number: number) =>
      counted(`approve.with.${kind}`)(number),
    needYou: counted("count.needYou"),
    alike: counted("samples.alike"),
    differ: counted("samples.differ"),
    sampleComments: counted("samples.comments"),
    files: counted("count.files"),
    codeFiles: counted("count.codeFiles"),
    changesReviewed: (done: number, total: number) =>
      total === 1
        ? t("review.progress.one", { done: format(done) })
        : t("review.progress.many", { done: format(done), total: format(total) }),
    left: counted("count.left"),
    leftHere: counted("changes.left"),
    support: (kind: SupportKind | null, number: number) =>
      counted(`support.${kind ?? "other"}`)(number),
    returned: counted("count.returned"),
    removedTests: counted("count.removedTests"),
    moved: counted("count.moved"),
    deleted: counted("count.deleted"),
    edited: counted("count.edited"),
    supporting: counted("count.supporting"),
    others: (number: number) => t("changes.group.others", { number: format(number) }),
    similar: (number: number) => t("changes.group.similar", { number: format(number) }),
    decisions: counted("count.decisions"),
    unmodified: counted("count.unmodified"),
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

type Code = NonNullable<ReturnType<typeof refusal>>["error"];

const refusals: Partial<Record<Code, TranslationKey>> = {
  account_unreachable: "failure.accountUnreachable",
  binary_file: "failure.binary",
  computer_off: "failure.computerOff",
  change_moved: "failure.changeMoved",
  file_changed: "failure.fileChanged",
  file_too_large: "failure.tooLarge",
  forbidden_path: "failure.forbiddenPath",
  git_failed: "failure.git",
  missing_folder: "failure.missingFolder",
  missing_ref: "failure.missingRef",
  no_worktree: "failure.noWorktree",
  not_signed_in: "error.notSignedIn",
  not_found: "failure.notFound",
  not_linked: "failure.notLinked",
  nothing_to_send: "failure.nothingToSend",
  storage_full: "failure.storageFull",
  too_many_changes: "failure.tooManyChanges",
  wrong_branch: "failure.wrongBranch",
};

export function failureWords(error: unknown): { word: TranslationKey; detail?: string } {
  const refused = refusal(error);
  return {
    word:
      (refused && refusals[refused.error]) ??
      (error instanceof TypeError ? "unreachable.title" : "failure.unknown"),
    ...(refused && "detail" in refused && refused.detail ? { detail: refused.detail } : {}),
  };
}

export const silentWords = (t: Translate, folder: string | undefined) =>
  folder === undefined ? undefined : t("project.folders.silent", { folder });
