import type { FileDiff } from "@porcelain/contracts";
import { type Hunk, knownLines, parsePatch } from "@porcelain/contracts/rules";
import type { Translate, TranslationKey } from "@porcelain/i18n";
import { useTokens } from "../code/use-tokens.ts";

export interface Patched {
  readonly path: string;
  readonly hunks: readonly Hunk[];
  readonly before: string | null;
  readonly after: string | null;
  readonly whole?: Patched;
}

export const diffLooks = ["since", "whole"] as const;

export function patchedFile(
  path: string,
  { file, patch, before, after, tooLarge }: FileDiff,
): { patched: Patched } | { unshown: TranslationKey } {
  if (tooLarge) return { unshown: "failure.tooLarge" };
  if (file.binary) return { unshown: "failure.binary" };
  return { patched: { path, hunks: parsePatch(patch)[0]?.hunks ?? [], before, after } };
}

export const codeOf = ({ hunks, before, after }: Omit<Patched, "path">) => ({
  before: before ?? knownLines(hunks, "before"),
  after: after ?? knownLines(hunks, "after"),
});

export function patchedSince(path: string, diff: FileDiff) {
  const all = patchedFile(path, diff);
  if (!diff.since || "unshown" in all) return undefined;
  const { from, patch, before } = diff.since;
  const hunks = parsePatch(patch)[0]?.hunks ?? [];
  const patched: Patched = { path, hunks, before, after: diff.after, whole: all.patched };
  const count = (kind: "added" | "removed") =>
    hunks.reduce((sum, { rows }) => sum + rows.filter((row) => row.kind === kind).length, 0);
  return { from, patched, additions: count("added"), deletions: count("removed") };
}

export const sinceWords = (t: Translate, from: NonNullable<FileDiff["since"]>["from"]) => ({
  label: t("proof.look"),
  options: [
    { value: "since" as const, label: t(`changes.since.${from}`) },
    { value: "whole" as const, label: t("changes.whole") },
  ],
});

export function useDiffTokens({ path, ...patched }: Patched) {
  const { before, after } = codeOf(patched);
  return { beforeTokens: useTokens(path, before), afterTokens: useTokens(path, after) };
}
