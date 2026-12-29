import { type Changes, type Surprise, surpriseKinds } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";

export const surprisesByKind = (t: Translate, surprises: readonly Surprise[]) =>
  [...surpriseKinds, "other" as const]
    .map((kind) => ({
      kind,
      title: t(`surprises.${kind}`),
      lines: surprises.filter((line) => line.kind === kind),
    }))
    .filter(({ lines }) => lines.length > 0);

export interface Lines {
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
  return { ...lines, note: "", tone: "celadon" as const };
}
