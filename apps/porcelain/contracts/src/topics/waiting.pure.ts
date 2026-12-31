import type { ListedTopic } from "./schemas.ts";

export const settledStatuses = new Set<ListedTopic["status"]>(["approved", "closed"]);

export const waitsForReview = ({ draft, merged, status }: ListedTopic) =>
  !draft && !merged && !settledStatuses.has(status);
