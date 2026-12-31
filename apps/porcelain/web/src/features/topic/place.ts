import { changeScopeSchema } from "@porcelain/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

const text = z
  .union([z.string().min(1), z.number().transform(String)])
  .optional()
  .catch(undefined);
const line = z.coerce.number().int().min(1).optional().catch(undefined);

export const placeSchema = z.object({
  briefing: z.enum(["open", "behind"]).optional().catch(undefined),
  comment: text,
  evidence: text,
  scope: changeScopeSchema.unwrap().optional().catch(undefined),
  path: text,
  find: text,
  from: line,
  to: line,
  side: z.literal("before").optional().catch(undefined),
  commit: text,
  proof: z.literal("open").optional().catch(undefined),
});

export type Place = z.infer<typeof placeSchema>;

export function shownIn({ briefing, commit, path, evidence }: Place) {
  if (briefing === "open") return "briefing";
  if (commit) return "commit";
  if (path) return "path";
  return evidence ? "evidence" : undefined;
}

export const coversPage = (place: Place) =>
  place.proof !== undefined || shownIn(place) === "evidence";

const route = getRouteApi("/_signedIn/_shell/topics/$topicId/review");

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
      const { proof: _proof, evidence: _evidence, comment: _comment, ...rest } = place;
      void navigate({ search: rest, replace: true });
    },
  };
}
