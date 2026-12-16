import { v4ActiveListsKey } from "../imports/active-lists.ts";
import { useQueryClient } from "@tanstack/react-query";
import { listsKey, reloadsUnlessChanging } from "./keys.ts";

export function useRefreshLists() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.refetchQueries({ queryKey: v4ActiveListsKey, type: "active" }),
      queryClient.refetchQueries({
        queryKey: listsKey,
        type: "active",
        predicate: reloadsUnlessChanging(queryClient),
      }),
    ]);
  };
}
