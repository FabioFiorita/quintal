import { listAsked, reviewLists } from "@porcelain/client";
import { changeScopeSchema, decisionChoices } from "@porcelain/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

const text = z
  .union([z.string().min(1), z.number().transform(String)])
  .optional()
  .catch(undefined);
const line = z.coerce.number().int().min(1).optional().catch(undefined);

export const placeSchema = z.object({
  list: z.enum(reviewLists).optional().catch(undefined),
  briefing: z.enum(["open", "behind"]).optional().catch(undefined),
  claim: text,
  cite: line,
  reply: z.enum(decisionChoices).exclude(["approve"]).optional().catch(undefined),
  evidence: text,
  scope: changeScopeSchema.unwrap().optional().catch(undefined),
  path: text,
  find: text,
  from: line,
  to: line,
  commit: text,
  answer: text,
  proof: z.literal("open").optional().catch(undefined),
});

export type Place = z.infer<typeof placeSchema>;

export function shownIn({ briefing, commit, path, evidence, claim }: Place) {
  if (briefing === "open") return "briefing";
  if (commit) return "commit";
  if (path) return "path";
  if (evidence) return "evidence";
  return claim ? "claim" : undefined;
}

const route = getRouteApi("/topics/$topicId/$view");

export function usePlace() {
  const { topicId, view } = route.useParams();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const inReview = view === "review";
  const place = inReview ? { ...search, list: listAsked(search) } : search;
  const { list, scope, find } = place;
  const kept = inReview ? { list, scope, find } : {};
  return {
    topicId,
    view,
    place,
    show: (next: Place) => void navigate({ search: { ...kept, ...next, proof: "open" } }),
    pick: (next: Place) => void navigate({ search: { ...kept, ...next }, replace: true }),
    closeProof: () => void navigate({ search: { ...place, proof: undefined }, replace: true }),
  };
}
