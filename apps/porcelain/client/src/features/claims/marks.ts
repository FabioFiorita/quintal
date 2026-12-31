import {
  isOutdated,
  stillStands,
  waitsForCheck,
  type Claim,
  type Evidence,
} from "@porcelain/contracts";
import type { Attached } from "../changes/attach.ts";
import { countWords } from "../../words.ts";

const wantsYou = (claim: Claim) =>
  !stillStands(claim) &&
  (claim.status === "doubt" || claim.status === "stale" || isOutdated(claim));

const ranks: Record<Claim["status"], number> = { doubt: 0, stale: 1, unchecked: 2, proven: 3 };

const rank = (claim: Claim) =>
  claim.status === "proven" && isOutdated(claim) ? ranks.stale : ranks[claim.status];

export const claimsToRead = (claims: readonly Claim[]) => ({
  claims: [...claims].sort((one, other) => rank(one) - rank(other)),
  waiting: claims.filter(wantsYou).length,
  toCheck: claims.filter(waitsForCheck).map(({ id }) => id),
});

export interface Shown {
  readonly why: string;
  readonly title: string;
  readonly mark?: Claim["status"] | undefined;
}

export interface GroupMark {
  readonly kind: Claim["status"] | Evidence["kind"];
  readonly asks: boolean;
  readonly words: string;
  readonly ids: readonly string[];
  readonly target: { readonly claim?: string; readonly evidence?: string };
}

export function groupMarks(
  language: Parameters<typeof countWords>[0],
  { claims, evidence }: Attached,
): GroupMark[] {
  const counts = countWords(language);
  const read = claimsToRead(claims).claims;
  const [asking, others] = [read.filter(wantsYou), read.filter((claim) => !wantsYou(claim))];
  const amber = Map.groupBy(asking, ({ status }) => (status === "doubt" ? "doubt" : "stale"));
  const media = Map.groupBy(evidence, ({ kind }) => kind);
  const waits = others.some(waitsForCheck);
  const mark = (
    kind: GroupMark["kind"],
    word: Parameters<typeof counts.marks>[0],
    some: readonly { readonly id: string }[],
  ) => ({ kind, words: counts.marks(word, some.length), ids: some.map(({ id }) => id) });
  return [
    ...[...amber].map(([kind, some]) => ({
      ...mark(kind, kind, some),
      asks: true,
      target: { claim: some[0]!.id },
    })),
    ...others.slice(0, 1).map(({ id }) => ({
      ...mark(waits ? "unchecked" : "proven", "claims", others),
      asks: false,
      target: { claim: id },
    })),
    ...[...media].map(([kind, some]) => ({
      ...mark(kind, kind, some),
      asks: false,
      target: { evidence: some[0]!.id },
    })),
  ];
}

const isMetric = ({ kind }: Evidence) => kind === "metric";

export const onePageWith = (evidence: readonly Evidence[], item: Evidence) =>
  isMetric(item)
    ? [item, ...evidence.filter((other) => isMetric(other) && other.id !== item.id)]
    : [item];

function pagesOf(evidence: readonly Evidence[], open: string | undefined) {
  const metrics = evidence.filter(isMetric);
  const shown = metrics.find(({ id }) => id === open) ?? metrics[0];
  return evidence
    .filter((item) => !isMetric(item) || item === metrics[0])
    .map((item) => (isMetric(item) ? shown! : item));
}

export function stepsAround(
  { claims, evidence }: Attached,
  open: { readonly claim?: string | undefined; readonly evidence?: string | undefined },
  shows: "claim" | "evidence",
) {
  const pages = shows === "claim" ? claimsToRead(claims).claims : pagesOf(evidence, open.evidence);
  const ids = pages.map(({ id }) => id);
  const at = ids.indexOf(open[shows] ?? "");
  if (at < 0 || ids.length < 2) return undefined;
  return { at: at + 1, total: ids.length, previous: ids[at - 1], next: ids[at + 1] };
}
