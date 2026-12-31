import { type ChangedFile, type Changes, nameOf, type reviewSet } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import type { FileGroup, FilePart, groupProgress } from "./arrange.ts";
import { countWords } from "../../words.ts";

type Language = { t: Translate; locale: Locale };

export function reviewWords(
  language: Language,
  { inReview, isAll, left }: ReturnType<typeof reviewSet>,
  changes: ReturnType<typeof groupProgress> | undefined,
) {
  const { t } = language;
  const counts = countWords(language);
  const reviewed = inReview.length - left;
  const files = isAll ? counts.files(inReview.length) : counts.codeFiles(inReview.length);
  const done = counts.format(reviewed);
  return {
    left: left > 0 ? counts.left(left) : t("changes.allReviewed"),
    progress: changes
      ? counts.changesReviewed(changes.done, changes.total)
      : t("review.progress.files", { done, files }),
    files: changes ? (reviewed > 0 ? t("review.files.done", { done, files }) : files) : "",
  };
}

export function sizeWords(language: Language, { files, related }: Changes) {
  const routine = files.filter(({ supporting }) => supporting).length;
  if (routine === 0 || !related?.groups.some(({ quick }) => quick)) return "";
  const { t } = language;
  const counts = countWords(language);
  return t("changes.size", {
    files: counts.files(files.length),
    routine: counts.format(routine),
    read: counts.format(files.length - routine),
  });
}

function quickFacts(language: Language, { quick, every, done }: FileGroup) {
  if (!quick || done) return [];
  const counts = countWords(language);
  const count = (words: (number: number) => string, holds: (file: ChangedFile) => boolean) => {
    const number = every.filter(holds).length;
    return number > 0 ? [words(number)] : [];
  };
  return [
    ...count(counts.moved, ({ supporting, status }) => supporting && status === "renamed"),
    ...count(counts.deleted, ({ supporting, status }) => supporting && status === "deleted"),
    ...count(counts.edited, ({ supporting }) => !supporting),
  ];
}

const tones = { celadon: "celadon", quiet: "quiet" } as const;

export function describeGroup(language: Language, group: FileGroup) {
  const { title, summary, inReview, done, parts } = group;
  const { t } = language;
  const counts = countWords(language);
  const waiting = inReview.filter(({ reviewed }) => !reviewed);
  const folds = {
    edited: counts.files,
    first: counts.files,
    rest: counts.files,
    section: counts.files,
    reviewed: counts.files,
    supporting: counts.supporting,
    similar: title ? counts.similar : counts.files,
    others: counts.others,
  } satisfies Record<FilePart["kind"], (number: number) => string>;
  const headings: Partial<Record<FilePart["kind"], string>> = {
    edited: t("changes.quick.edited"),
    first: t("changes.group.first"),
    supporting: t("changes.supporting"),
  };
  const removedIn = (files: FilePart["files"]) => {
    const removed = files.filter(
      ({ supportKind, status }) => supportKind === "tests" && status === "deleted",
    ).length;
    return removed > 0 ? counts.removedTests(removed) : "";
  };
  const noteOf = ({ kind, named, inside, files, folds: isFold, open }: FilePart) => {
    if (named) return open ? named.summary : "";
    return kind === "supporting" && isFold && inside === undefined ? removedIn(files) : "";
  };
  const namesOf = ({ kind, named, inside, files }: FilePart) => {
    if (named) return { words: named.title, heading: named.title };
    if (inside === undefined) {
      return { words: folds[kind](files.length), heading: headings[kind] };
    }
    const words = counts.support(inside, files.length);
    return { words, heading: words };
  };
  return {
    done,
    title: title || t("changes.group.other"),
    summary: done ? "" : title ? summary : t("changes.group.other.body"),
    facts: quickFacts(language, group),
    state: done ? t("changes.reviewed") : counts.leftHere(waiting.length),
    parts: parts.map((part) => {
      const { kind, named, inside, files, folds: isFold } = part;
      const { words, heading } = namesOf(part);
      return {
        ...part,
        words,
        heading: isFold ? undefined : heading,
        note: noteOf(part),
        number: named && isFold ? counts.files(files.length) : "",
        tone: kind === "first" || kind === "edited" ? tones.celadon : tones.quiet,
        isNamed: named !== undefined,
        stands: named !== undefined && files.some(({ reviewed }) => !reviewed),
        isInside: inside !== undefined,
        reviewed: files.every(({ reviewed }) => reviewed),
        additions: files.reduce((sum, { additions }) => sum + additions, 0),
        deletions: files.reduce((sum, { deletions }) => sum + deletions, 0),
      };
    }),
  };
}

export type DescribedPart = ReturnType<typeof describeGroup>["parts"][number];

export function fileWords({ t }: Language, file: ChangedFile) {
  const { path, oldPath, status, returned } = file;
  const isSameName = oldPath !== null && nameOf(oldPath) === nameOf(path);
  return {
    status: returned
      ? t("changes.returned")
      : status === "modified"
        ? ""
        : t(isSameName ? "changes.moved" : `changes.${status}`),
    from: oldPath === null ? "" : t("moved.from", { path: oldPath }),
  };
}
