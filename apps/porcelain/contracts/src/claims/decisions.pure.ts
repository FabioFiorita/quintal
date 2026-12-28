import type { Claim } from "./schemas.ts";

type Decision = NonNullable<Claim["decision"]>;
type Decided = Claim & { decision: Decision };

export const waitsForCheck = ({ status }: Pick<Claim, "status">) =>
  status === "unchecked" || status === "stale";

export const isOutdated = ({ decision }: Pick<Claim, "decision">) => decision?.outdated === true;

export const stillStands = (claim: Claim): claim is Decided =>
  claim.decision !== undefined && !isOutdated(claim);

export const waitsToBeSent = (claim: Claim): claim is Decided =>
  stillStands(claim) && claim.decision.sentToAgentAt === undefined;
