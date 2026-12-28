import {
  isOutdated,
  stillStands,
  waitsForCheck,
  type Claim,
  type TopicDetail,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";

export function needsYou(t: Translate, claims: readonly Claim[]) {
  const reasonFor = (claim: Claim) => {
    if (stillStands(claim)) return undefined;
    if (claim.status === "doubt") return claim.verdictNote || t("claim.doubt");
    if (isOutdated(claim)) return t("needs.outdated");
    return claim.status === "stale" ? t("claim.moved") : undefined;
  };
  return {
    claims: claims.flatMap((claim) => {
      const reason = reasonFor(claim);
      return reason === undefined ? [] : [{ claim, reason }];
    }),
    toCheck: claims.filter(waitsForCheck).map(({ id }) => id),
  };
}

const writers = { builder: "briefing.builder", reader: "briefing.reader" } as const;

export function briefingOf(t: Translate, { topic, explainers }: TopicDetail) {
  const { summary } = topic;
  const page =
    explainers.find(({ kind }) => kind === "explainer") ??
    explainers.find(({ kind }) => kind === "walkthrough");
  if (!page) return undefined;
  const { writtenBy, headSha } = page;
  const heading = page.title === topic.title && summary ? summary : page.title;
  return {
    page,
    heading,
    body: heading === summary ? "" : summary,
    writer: t(writtenBy ? writers[writtenBy] : "briefing.unknown"),
    revision: headSha && t("briefing.revision", { revision: headSha.slice(0, 7) }),
    earlier: headSha !== null && headSha !== topic.headSha,
  };
}
