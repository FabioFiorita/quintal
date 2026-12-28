import { stillStands, type TopicDetail } from "@porcelain/contracts";
import type { Target } from "../topic/place.ts";
import type { TopicView } from "../topic/views.ts";

export function proofBeside(
  view: TopicView,
  target: Target,
  { claims, explainers }: Pick<TopicDetail, "claims" | "explainers">,
): Target {
  const chosen = target.commit ?? target.path ?? target.evidence ?? target.briefing;
  if (chosen || claims.some(({ id }) => id === target.claim) || view !== "review") return target;
  if (explainers.length > 0) return { list: target.list, briefing: "open" };
  return {
    list: target.list,
    claim: (claims.find((claim) => !stillStands(claim)) ?? claims[0])?.id,
  };
}
