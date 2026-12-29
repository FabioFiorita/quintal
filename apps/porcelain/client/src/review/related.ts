import { type ChangedFile, type Changes, nameOf, type reviewSet } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { useGroupChanges, useIsGrouping } from "../changes.ts";
import { useNewGroups } from "../queries.ts";
import type { FileGroup, FilePart, groupProgress } from "./arrange.ts";
import { countWords } from "./words.ts";

const makerNames = { claude: "Claude Code", codex: "Codex" } as const;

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

export function useRegrouping(
  t: Translate,
  topicId: string,
  { baseSha, headSha }: Pick<Changes, "baseSha" | "headSha">,
) {
  const { data, error, isFetching, refetch } = useNewGroups(topicId, baseSha, headSha);
  const failed = !isFetching && Boolean(error ?? data?.problem);
  return {
    failed,
    words: t(failed ? "changes.group.stale" : "changes.group.renewing"),
    retry: () => void refetch(),
  };
}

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

export function madeWords(
  t: Translate,
  { madeBy, current, surprises }: NonNullable<Changes["related"]>,
  working: boolean,
) {
  if (working) return t("changes.group.working");
  if (!current) return t("changes.group.stale");
  if (!madeBy) return t("changes.group.builder");
  const by = t("changes.group.by", { name: makerNames[madeBy] });
  if (surprises?.length) return by;
  return `${by}. ${t(surprises ? "surprises.none" : "surprises.unchecked")}`;
}

const tones = { celadon: "celadon", quiet: "quiet" } as const;

export function describeGroup(
  language: Language,
  { title, summary, inReview, done, parts }: FileGroup,
) {
  const { t } = language;
  const counts = countWords(language);
  const waiting = inReview.filter(({ reviewed }) => !reviewed);
  const folds = {
    first: counts.files,
    rest: counts.files,
    section: counts.files,
    reviewed: counts.files,
    supporting: counts.supporting,
    similar: title ? counts.similar : counts.files,
    others: counts.others,
    moved: counts.moved,
  } satisfies Record<FilePart["kind"], (number: number) => string>;
  const headings: Partial<Record<FilePart["kind"], string>> = {
    first: t("changes.group.first"),
    supporting: t("changes.supporting"),
  };
  const proofOf = (files: FilePart["files"]) => {
    const imports = files.filter(({ moved }) => moved === "imports").length;
    if (imports === 0) return t("moved.same");
    return t("moved.imports", { files: counts.files(imports) });
  };
  const removedIn = (files: FilePart["files"]) => {
    const removed = files.filter(
      ({ supportKind, status }) => supportKind === "tests" && status === "deleted",
    ).length;
    return removed > 0 ? counts.removedTests(removed) : "";
  };
  const noteOf = ({ kind, named, inside, files, folds: isFold, open }: FilePart) => {
    if (named) return open ? named.summary : "";
    if (kind === "moved") return proofOf(files);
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
        tone: kind === "first" ? tones.celadon : tones.quiet,
        isNamed: named !== undefined,
        stands:
          (named !== undefined || kind === "moved") && files.some(({ reviewed }) => !reviewed),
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
  const { path, oldPath, status, moved, returned } = file;
  const isSameName = oldPath !== null && nameOf(oldPath) === nameOf(path);
  const proof = moved ? t(moved === "same" ? "moved.file.same" : "moved.file.imports") : "";
  return {
    status: returned
      ? t("changes.returned")
      : moved
        ? proof
        : status === "modified"
          ? ""
          : t(isSameName ? "changes.moved" : `changes.${status}`),
    from: oldPath === null ? "" : t("moved.from", { path: oldPath }),
    proof: moved ? t(moved === "same" ? "moved.same" : "moved.imports.only") : "",
  };
}
