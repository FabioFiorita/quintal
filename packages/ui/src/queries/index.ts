import type { UseQueryResult } from "@tanstack/react-query";

export function firstAnswerPending({
  isEnabled,
  isPending,
  fetchStatus,
  isFetched,
}: UseQueryResult) {
  return isEnabled && isPending && fetchStatus === "fetching" && !isFetched;
}
