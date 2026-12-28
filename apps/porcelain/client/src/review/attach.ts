import type { Claim, Evidence, TopicDetail } from "@porcelain/contracts";
import { filesOf, type Sorted } from "./arrange.ts";

export interface Attached {
  readonly claims: readonly Claim[];
  readonly evidence: readonly Evidence[];
}

export function wholeChange(
  { topic, explainers }: Pick<TopicDetail, "topic" | "explainers">,
  attached: Attached,
) {
  const summary = explainers.length > 0 ? "" : topic.summary;
  const isEmpty = !summary && attached.claims.length + attached.evidence.length === 0;
  return isEmpty ? undefined : { summary, attached };
}

export function attach(
  { claims, evidence }: Pick<TopicDetail, "claims" | "evidence">,
  sorted: readonly Sorted[],
) {
  const homes = new Map(
    sorted.flatMap((group) =>
      filesOf(group).map(({ path, supporting }) => [path, { key: group.key, supporting }] as const),
    ),
  );
  const onlyHome = (claim: Claim | undefined) => {
    const cited = claim?.citations.flatMap(({ path }) => homes.get(path) ?? []) ?? [];
    const code = cited.filter(({ supporting }) => !supporting);
    const keys = new Set((code.length > 0 ? code : cited).map(({ key }) => key));
    return keys.size === 1 ? [...keys][0] : undefined;
  };
  const claimHomes = Map.groupBy(claims, onlyHome);
  const placed = new Map(sorted.flatMap(({ key, evidence: ids }) => ids.map((id) => [id, key])));
  const shown = new Set([...homes.values()].map(({ key }) => key));
  const evidenceHomes = Map.groupBy(evidence, ({ id, claimId }) => {
    const group = placed.get(id);
    if (group !== undefined && shown.has(group)) return group;
    return onlyHome(claims.find((claim) => claim.id === claimId));
  });
  return (key: string | undefined): Attached => ({
    claims: claimHomes.get(key) ?? [],
    evidence: evidenceHomes.get(key) ?? [],
  });
}
