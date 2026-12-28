import {
  isOutdated,
  stillStands,
  waitsForCheck,
  type Claim,
  type Evidence,
  type TopicDetail,
} from "@porcelain/contracts";
import type { Translate, TranslationKey } from "@porcelain/i18n";
import type { Attached, Home } from "./attach.ts";
import { countWords } from "./words.ts";

export const reviewLists = ["changes", "claims", "evidence"] as const;
export type ReviewList = (typeof reviewLists)[number];

interface Asked {
  readonly list?: ReviewList | undefined;
  readonly claim?: string | undefined;
  readonly evidence?: string | undefined;
}

export const listNames: Record<ReviewList, TranslationKey> = {
  changes: "review.changes",
  claims: "review.claims",
  evidence: "review.evidence",
};

export const listAsked = ({ list, claim, evidence }: Asked): ReviewList =>
  list ?? (claim ? "claims" : evidence ? "evidence" : "changes");

const wantsYou = (claim: Claim) =>
  !stillStands(claim) &&
  (claim.status === "doubt" || claim.status === "stale" || isOutdated(claim));

export function reasonFor(t: Translate, claim: Claim) {
  if (!wantsYou(claim)) return undefined;
  if (claim.status === "doubt") return claim.verdictNote || t("claim.doubt");
  return t(isOutdated(claim) ? "needs.outdated" : "claim.moved");
}

const ranks: Record<Claim["status"], number> = { doubt: 0, stale: 1, unchecked: 2, proven: 3 };

const rank = (claim: Claim) =>
  claim.status === "proven" && isOutdated(claim) ? ranks.stale : ranks[claim.status];

export const claimsToRead = (claims: readonly Claim[]) => ({
  claims: [...claims].sort((one, other) => rank(one) - rank(other)),
  waiting: claims.filter(wantsYou).length,
  toCheck: claims.filter(waitsForCheck).map(({ id }) => id),
});

export function reviewTabs(
  { claims, evidence }: Pick<TopicDetail, "claims" | "evidence">,
  changes: number,
  asked: ReviewList,
) {
  const numbers = { changes, claims: claims.length, evidence: evidence.length };
  const tabs = reviewLists
    .filter((list) => list === "changes" || numbers[list] > 0)
    .map((list) => ({
      list,
      number: numbers[list],
      waiting: list === "claims" ? claimsToRead(claims).waiting : 0,
    }));
  return { tabs, open: tabs.some(({ list }) => list === asked) ? asked : ("changes" as const) };
}

export interface Shown {
  readonly why: string;
  readonly title: string;
  readonly mark?: Claim["status"] | undefined;
}

export interface GroupMark {
  readonly kind: "doubt" | "stale" | Evidence["kind"];
  readonly words: string;
  readonly ids: readonly string[];
  readonly target: { readonly claim?: string; readonly evidence?: string };
}

export function groupMarks(
  language: Parameters<typeof countWords>[0],
  { claims, evidence }: Attached,
): GroupMark[] {
  const counts = countWords(language);
  const amber = Map.groupBy(claimsToRead(claims).claims.filter(wantsYou), ({ status }) =>
    status === "doubt" ? "doubt" : "stale",
  );
  const media = Map.groupBy(evidence, ({ kind }) => kind);
  return [...amber, ...media].map(([kind, some]) => {
    const ids = some.map(({ id }) => id);
    const asksYou = kind === "doubt" || kind === "stale";
    return {
      kind,
      words: kind === "doubt" ? counts.doubts(ids.length) : counts.marks(kind, ids.length),
      ids,
      target: { [asksYou ? "claim" : "evidence"]: ids[0] },
    };
  });
}

export function stepsAround(
  homes: readonly Home[],
  { list, claim, evidence }: Asked,
  shows: "claim" | "evidence",
) {
  const open = shows === "claim" ? claim : evidence;
  if (!open) return undefined;
  const idsIn = (home: Home) =>
    shows === "claim"
      ? claimsToRead(home.claims)
          .claims.filter((one) => one.id === open || wantsYou(one))
          .map(({ id }) => id)
      : home.evidence.map(({ id }) => id);
  const ids =
    list === shows
      ? homes.flatMap(idsIn)
      : (homes
          .filter(({ path }) => path)
          .map(idsIn)
          .find((some) => some.includes(open)) ?? []);
  const at = ids.indexOf(open);
  if (at < 0 || ids.length < 2) return undefined;
  return { at: at + 1, total: ids.length, previous: ids[at - 1], next: ids[at + 1] };
}

export type Steps = NonNullable<ReturnType<typeof stepsAround>>;
