import type { TopicDetail } from "@porcelain/contracts";
import { nextToDecide } from "../claims/next.ts";
import type { Target } from "../topic/place.ts";
import type { TopicView } from "../topic/views.ts";

export function proofBeside(
  view: TopicView,
  target: Target,
  { claims, evidence }: Pick<TopicDetail, "claims" | "evidence">,
): Target {
  const chosen = target.commit ?? target.path ?? target.evidence;
  if (chosen || claims.some(({ id }) => id === target.claim)) return target;
  if (view === "evidence") return { evidence: evidence[0]?.id };
  if (view === "explainer" || view === "claims") {
    return { claim: (nextToDecide(claims) ?? claims[0])?.id };
  }
  return {};
}
