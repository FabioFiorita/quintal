import type { ChangedFile, Changes } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { type Lines, surpriseAt } from "./surprises.ts";
import { countWords } from "./words.ts";

export function breaksIn(
  language: Parameters<typeof countWords>[0],
  breaks: Changes["breaks"] | undefined,
  files: readonly ChangedFile[],
) {
  const paths = new Set(files.map(({ path }) => path));
  const tried = (breaks ?? []).filter(({ path }) => paths.has(path));
  if (tried.length === 0) return undefined;
  const unnoticed = tried.filter(({ noticed }) => !noticed);
  const counts = countWords(language);
  return {
    unnoticed,
    words:
      unnoticed.length > 0
        ? counts.unnoticedBreaks(unnoticed.length, tried.length)
        : counts.noticedBreaks(tried.length),
  };
}

export function noteOnLine(
  t: Translate,
  { related, breaks }: Pick<Changes, "related" | "breaks">,
  at: Lines,
) {
  const surprise = surpriseAt({ related }, at);
  const broken = breaks?.find(
    ({ noticed, path, line }) => !noticed && path === at.path && line === at.from && !at.side,
  );
  const line = broken?.becomes.trim();
  const missed = line ? t("breaks.changed", { line }) : t("breaks.removed");
  return [surprise?.why, broken && missed].filter(Boolean).join(" ");
}
