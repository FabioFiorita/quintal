import type { ClaimStatus } from "../values.pure.ts";
import type { ListedTopic } from "./schemas.ts";

export const waitingStatuses = [
  "doubt",
  "stale",
  "unchecked",
] as const satisfies readonly ClaimStatus[];
export const settledStatuses = new Set<ListedTopic["status"]>(["approved", "closed"]);

export const waitsForReview = ({ draft, status, claims }: ListedTopic) =>
  !draft && !settledStatuses.has(status) && waitingStatuses.some((waits) => claims[waits] > 0);
