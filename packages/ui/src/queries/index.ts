import type { UseQueryResult } from "@tanstack/react-query";

export function firstAnswerPending({ isPending, fetchStatus, isFetched }: UseQueryResult) {
  return isPending && fetchStatus === "fetching" && !isFetched;
}
