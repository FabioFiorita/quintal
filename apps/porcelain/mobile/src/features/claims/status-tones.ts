import type { Claim } from "@porcelain/contracts";
import type { WordsTone } from "../../ui/index.ts";

export const statusTones: Record<Claim["status"], WordsTone> = {
  proven: "celadon",
  doubt: "amber",
  stale: "amber",
  unchecked: "quiet",
};
