import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

export function useCacheFailures(
  onMutationFailure: (client: QueryClient, failed: (error: unknown) => void) => () => void,
  onFailure: (error: unknown) => void,
) {
  const queryClient = useQueryClient();
  const failed = useEffectEvent(onFailure);
  useEffect(() => {
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") failed(event.action.error);
    });
    const stopMutations = onMutationFailure(queryClient, failed);
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [queryClient, onMutationFailure]);
}
