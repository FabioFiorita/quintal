import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

export function useCacheFailures(onFailure: (error: unknown) => void) {
  const queryClient = useQueryClient();
  const failed = useEffectEvent(onFailure);
  useEffect(() => {
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") failed(event.action.error);
    });
    const stopMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") failed(event.action.error);
    });
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [queryClient]);
}
