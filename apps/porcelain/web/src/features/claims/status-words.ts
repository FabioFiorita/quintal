import type { Claim } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";

export const statusWords: Record<Claim["status"], TranslationKey> = {
  proven: "claim.proven",
  doubt: "claim.doubt",
  stale: "claim.stale",
  unchecked: "claim.notChecked",
};

export const statusColors: Record<Claim["status"], string> = {
  proven: "text-celadon-ink",
  doubt: "text-amber-ink",
  stale: "text-amber-ink",
  unchecked: "text-muted-foreground",
};

export const waitsForCheck = ({ status }: Pick<Claim, "status">) =>
  status === "unchecked" || status === "stale";

export function lineRange({ startLine, endLine }: { startLine: number; endLine: number }) {
  return startLine === endLine ? String(startLine) : `${startLine}–${endLine}`;
}

export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
