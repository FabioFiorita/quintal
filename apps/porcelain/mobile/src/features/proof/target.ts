import type { TopicDetail } from "@porcelain/contracts";
import type { Target } from "../topic/place.ts";

export function proofBeside(
  target: Target,
  { explainers }: Pick<TopicDetail, "explainers">,
): Target {
  if (target.commit ?? target.path ?? target.evidence ?? target.briefing) return target;
  return explainers.length > 0 ? { briefing: "open" } : {};
}
