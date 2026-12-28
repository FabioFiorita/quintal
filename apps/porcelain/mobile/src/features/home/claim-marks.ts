import type { ListedTopic } from "@porcelain/contracts";
import { claimStatuses, type ClaimStatus } from "@porcelain/contracts/rules";

export const claimMarks = (claims: ListedTopic["claims"]): ClaimStatus[] =>
  claimStatuses.flatMap((status) => Array.from({ length: claims[status] }, () => status));
