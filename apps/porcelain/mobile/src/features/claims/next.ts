import { stillStands, type Claim } from "@porcelain/contracts";

export function nextToDecide(claims: readonly Claim[], after?: string) {
  const at = claims.findIndex(({ id }) => id === after);
  const rest = at < 0 ? claims : [...claims.slice(at + 1), ...claims.slice(0, at)];
  return rest.find((claim) => !stillStands(claim));
}
