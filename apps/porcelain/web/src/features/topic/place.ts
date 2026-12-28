import { changeScopeSchema } from "@porcelain/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

const text = z
  .union([z.string().min(1), z.number().transform(String)])
  .optional()
  .catch(undefined);
const line = z.coerce.number().int().min(1).optional().catch(undefined);

export const placeSchema = z.object({
  briefing: z.literal("open").optional().catch(undefined),
  claim: text,
  cite: line,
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

const route = getRouteApi("/topics/$topicId/$view");

export function usePlace() {
  const { topicId, view } = route.useParams();
  const place = route.useSearch();
  const navigate = route.useNavigate();
  return {
    topicId,
    view,
    place,
    show: (next: Place) => void navigate({ search: { ...next, proof: "open" } }),
    pick: (next: Place) => void navigate({ search: next, replace: true }),
    closeProof: () => void navigate({ search: { ...place, proof: undefined }, replace: true }),
  };
}
