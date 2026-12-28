import type { ChangedFile, Changes } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { useGroupChanges, useIsGrouping } from "../changes.ts";
import type { FileGroup } from "./arrange.ts";
import { countWords } from "./words.ts";

const makerNames = { claude: "Claude Code", codex: "Codex" } as const;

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
  language: { t: Translate; locale: Locale },
  { title, summary, files, first, folded, unfolded }: FileGroup,
) {
  const { t } = language;
  const counts = countWords(language);
  const waiting = files.filter(({ reviewed }) => !reviewed);
  const done = waiting.length === 0;
  const total = (key: "additions" | "deletions") =>
    folded.reduce((sum: number, file: ChangedFile) => sum + file[key], 0);
  const words = done || !title ? counts.files(folded.length) : counts.similar(folded.length);
  return {
    title: title || t("changes.group.other"),
    summary: done ? "" : title ? summary : t("changes.group.other.body"),
    done,
    toMark: done ? files : waiting,
    state: done ? t("changes.reviewed") : counts.leftHere(waiting.length),
    readFirst: first.length > 0 && folded.length > 0,
    fold: folded.length > 0 && {
      words,
      open: unfolded.length === folded.length,
      additions: total("additions"),
      deletions: total("deletions"),
    },
  };
}
