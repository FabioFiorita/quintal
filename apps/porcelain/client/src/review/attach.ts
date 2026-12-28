import type { Claim, Evidence, TopicDetail } from "@porcelain/contracts";
import type { Sorted } from "./arrange.ts";

export interface Attached {
  readonly claims: readonly Claim[];
  readonly evidence: readonly Evidence[];
}

export interface Home extends Attached {
  readonly key: string;
  readonly title: string;
  readonly path: string | undefined;
}

export function attach(
  { claims, evidence }: Pick<TopicDetail, "claims" | "evidence">,
  sorted: readonly Sorted[],
  hides: boolean,
) {
  const homes = new Map(
    sorted.flatMap(({ key, core, repeats }) => {
      const files = [...core, ...repeats];
      if (!files.some(({ supporting }) => !hides || !supporting)) return [];
      return files.map(({ path, supporting }) => [path, { key, supporting }] as const);
    }),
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
