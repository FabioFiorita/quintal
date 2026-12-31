import type { Evidence } from "@porcelain/contracts";
import { countWords } from "../../words.ts";

export interface GroupMark {
  readonly kind: Evidence["kind"];
  readonly words: string;
  readonly ids: readonly string[];
  readonly first: string;
}

export function groupMarks(
  language: Parameters<typeof countWords>[0],
  evidence: readonly Evidence[],
): GroupMark[] {
  const counts = countWords(language);
  return [...Map.groupBy(evidence, ({ kind }) => kind)].map(([kind, some]) => ({
    kind,
    words: counts.evidence(kind, some.length),
    ids: some.map(({ id }) => id),
    first: some[0]!.id,
  }));
}

const isMetric = ({ kind }: Evidence) => kind === "metric";

export const onePageWith = (evidence: readonly Evidence[], item: Evidence) =>
  isMetric(item)
    ? [item, ...evidence.filter((other) => isMetric(other) && other.id !== item.id)]
    : [item];

export function stepsAround(evidence: readonly Evidence[], open: string | undefined) {
  const metrics = evidence.filter(isMetric);
  const shown = metrics.find(({ id }) => id === open) ?? metrics[0];
  const ids = evidence
    .filter((item) => !isMetric(item) || item === metrics[0])
    .map((item) => (isMetric(item) ? shown! : item).id);
  const at = ids.indexOf(open ?? "");
  if (at < 0 || ids.length < 2) return undefined;
  return { at: at + 1, total: ids.length, previous: ids[at - 1], next: ids[at + 1] };
}
