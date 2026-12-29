import type { TopicDetail } from "@porcelain/contracts";
import type { Target } from "../topic/place.ts";

export function proofBeside(
  target: Target,
  { claims, explainers }: Pick<TopicDetail, "claims" | "explainers">,
): Target {
  const chosen = target.commit ?? target.path ?? target.evidence ?? target.briefing;
  if (chosen || claims.some(({ id }) => id === target.claim)) return target;
  return explainers.length > 0 ? { briefing: "open" } : {};
}
