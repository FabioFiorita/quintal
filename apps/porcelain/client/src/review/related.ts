import type { Changes } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { useGroupChanges, useIsGrouping } from "../changes.ts";
import type { FileGroup, FilePart, groupProgress, reviewSet } from "./arrange.ts";
import { countWords } from "./words.ts";

export const makerNames = { claude: "Claude Code", codex: "Codex" } as const;

type Language = { t: Translate; locale: Locale };

export function useGrouping(topicId: string) {
  const { mutate, error, data } = useGroupChanges(topicId);
  const working = useIsGrouping(topicId);
  return {
    group: () => mutate(false),
    groupAgain: () => mutate(true),
    working,
    error,
    failed: !working && Boolean(error ?? data?.problem),
  };
}

export function reviewWords(
  language: Language,
  { inReview, supporting, supportKinds, hides, left }: ReturnType<typeof reviewSet>,
  changes: ReturnType<typeof groupProgress> | undefined,
) {
  const { t } = language;
  const counts = countWords(language);
  const reviewed = inReview.length - left;
  const kinds = supportKinds
    .map(({ kind, files }) => counts.support(kind, files.length))
    .join(", ");
  const files = hides ? counts.codeFiles(inReview.length) : counts.files(inReview.length);
  const done = counts.format(reviewed);
  return {
    left:
      left > 0 ? counts.left(left) : t(hides ? "changes.allReviewed.shown" : "changes.allReviewed"),
    progress: changes
      ? counts.changesReviewed(changes.done, changes.total)
      : t("review.progress.files", { done, files }),
    files: changes ? (reviewed > 0 ? t("review.files.done", { done, files }) : files) : "",
    hidden: t("review.hidden", { number: counts.format(supporting) }),
    supporting: t(hides ? "review.hidden.kinds" : "review.shown.kinds", {
      number: counts.format(supporting),
      kinds,
    }),
    toggle: t(hides ? "changes.supporting.show" : "changes.supporting.hide"),
  };
}

export function madeWords(
  t: Translate,
  { madeBy, current }: NonNullable<Changes["related"]>,
  working: boolean,
) {
  if (working) return t("changes.group.working");
  if (!current) return t("changes.group.stale");
  return madeBy ? t("changes.group.by", { name: makerNames[madeBy] }) : t("changes.group.builder");
}

export function describeGroup(
  language: Language,
  { title, summary, inReview, hidden, done, parts }: FileGroup,
) {
  const { t } = language;
  const counts = countWords(language);
  const waiting = inReview.filter(({ reviewed }) => !reviewed);
  const folds = {
    first: counts.files,
    rest: counts.files,
    reviewed: counts.files,
    supporting: counts.supporting,
    similar: title ? counts.similar : counts.files,
    tests: counts.lostTests,
  } satisfies Record<FilePart["kind"], (number: number) => string>;
  const headings: Partial<Record<FilePart["kind"], string>> = {
    first: t("changes.group.first"),
    tests: t("changes.group.tests"),
    supporting: t("changes.supporting"),
  };
  const namesOf = ({ kind, files, folds: isFold }: FilePart, inside: FilePart["inside"]) => {
    const words =
      inside === undefined ? folds[kind](files.length) : counts.support(inside, files.length);
    const heading = inside === undefined ? headings[kind] : words;
    return { words, heading: isFold ? undefined : heading };
  };
  return {
    done,
    title: title || t("changes.group.other"),
    summary: done ? "" : title ? summary : t("changes.group.other.body"),
    state: done ? t("changes.reviewed") : counts.leftHere(waiting.length),
    hidden: hidden > 0 ? t("review.hidden", { number: counts.format(hidden) }) : "",
    parts: parts.map(({ inside, ...part }) => ({
      ...part,
      isInside: inside !== undefined,
      ...namesOf(part, inside),
      additions: part.files.reduce((sum, { additions }) => sum + additions, 0),
      deletions: part.files.reduce((sum, { deletions }) => sum + deletions, 0),
    })),
  };
}
