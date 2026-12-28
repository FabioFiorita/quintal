import type { Claim } from "@porcelain/contracts";

export const statusColors: Record<Claim["status"], string> = {
  proven: "text-celadon-ink",
  doubt: "text-amber-ink",
  stale: "text-amber-ink",
  unchecked: "text-muted-foreground",
};
