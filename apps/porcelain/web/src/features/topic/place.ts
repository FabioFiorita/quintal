import { changeScopeSchema, decisionChoices } from "@porcelain/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

const text = z
  .union([z.string().min(1), z.number().transform(String)])
  .optional()
  .catch(undefined);
const line = z.coerce.number().int().min(1).optional().catch(undefined);

export const placeSchema = z.object({
  ask: z.enum(["open", "behind"]).optional().catch(undefined),
  briefing: z.enum(["open", "behind"]).optional().catch(undefined),
  claim: text,
  comment: text,
  cite: line,
  reply: z.enum(decisionChoices).exclude(["approve"]).optional().catch(undefined),
  evidence: text,
  scope: changeScopeSchema.unwrap().optional().catch(undefined),
  path: text,
  find: text,
  from: line,
  to: line,
  side: z.literal("before").optional().catch(undefined),
  at: text,
  commit: text,
  proof: z.literal("open").optional().catch(undefined),
});

export type Place = z.infer<typeof placeSchema>;

export function shownIn({ ask, briefing, commit, path, evidence, claim }: Place) {
  if (ask === "open") return "ask";
  if (briefing === "open") return "briefing";
  if (commit) return "commit";
  if (path) return "path";
  if (evidence) return "evidence";
  return claim ? "claim" : undefined;
}

export const coversPage = (place: Place) =>
  place.proof !== undefined || ["claim", "evidence"].includes(shownIn(place) ?? "");

const route = getRouteApi("/topics/$topicId/review");

export function usePlace() {
  const { topicId } = route.useParams();
  const place = route.useSearch();
  const navigate = route.useNavigate();
  const { scope, find } = place;
  const kept = { scope, find };
  return {
    topicId,
    place,
    kept,
    show: (next: Place) => void navigate({ search: { ...kept, ...next, proof: "open" } }),
    pick: (next: Place) => void navigate({ search: { ...kept, ...next }, replace: true }),
    closeProof: () => {
      const {
        proof: _proof,
        claim: _claim,
        evidence: _evidence,
        comment: _comment,
        ask: _ask,
        ...rest
      } = place;
      void navigate({ search: rest, replace: true });
    },
  };
}
