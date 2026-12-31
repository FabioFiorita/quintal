import {
  type Changes,
  type Comment,
  isSettled,
  type Surprise,
  surpriseKinds,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";

export function surprisesByKind(
  t: Translate,
  surprises: readonly Surprise[],
  comments: readonly Comment[],
) {
  const standing = surprises
    .map((line) => ({ ...line, opinion: comments.find(({ id }) => id === line.comment) }))
    .filter(({ opinion }) => !opinion || !isSettled(opinion));
  return [...surpriseKinds, "other" as const]
    .map((kind) => ({
      kind,
      title: t(`surprises.${kind}`),
      lines: standing.filter((line) => line.kind === kind),
    }))
    .filter(({ lines }) => lines.length > 0);
}

interface Lines {
  readonly path?: string | undefined;
  readonly from?: number | undefined;
  readonly to?: number | undefined;
  readonly side?: "before" | undefined;
}

export const surpriseAt = ({ related }: Pick<Changes, "related">, at: Lines) =>
  related?.surprises?.find(
    ({ path, side, line }) => path === at.path && line === at.from && side === (at.side ?? "after"),
  );

export function citedAt({ from, to, side }: Lines, note?: string) {
  if (from === undefined) return;
  const lines = { startLine: from, endLine: to ?? from, side };
  if (note) return { ...lines, note, tone: "amber" as const };
  return { ...lines, note: "", tone: "ink" as const };
}
