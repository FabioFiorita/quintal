import { useQueryClient } from "@tanstack/react-query";
import { listsKey, reloadsUnlessChanging } from "./keys.ts";

export function useRefreshLists() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.refetchQueries({
      queryKey: listsKey,
      type: "active",
      predicate: reloadsUnlessChanging(queryClient),
    });
}
