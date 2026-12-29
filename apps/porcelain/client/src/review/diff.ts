import type { FileDiff } from "@porcelain/contracts";
import { type Hunk, knownLines, parsePatch } from "@porcelain/contracts/rules";
import type { TranslationKey } from "@porcelain/i18n";
import { useTokens } from "./use-tokens.ts";

export interface Patched {
  readonly path: string;
  readonly hunks: readonly Hunk[];
  readonly before: string | null;
  readonly after: string | null;
}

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

export function useDiffTokens({ path, ...patched }: Patched) {
  const { before, after } = codeOf(patched);
  return { beforeTokens: useTokens(path, before), afterTokens: useTokens(path, after) };
}
