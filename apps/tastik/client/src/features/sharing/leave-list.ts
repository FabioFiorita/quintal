import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { forgetList } from "./keys.ts";

export function leaveListMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (listId: string) => client.leaveList(listId),
    onSuccess: (_nothing, listId, _result, { client: queryClient }) =>
      forgetList(queryClient, listId),
  });
}

export function useLeaveList() {
  return useMutation(leaveListMutationOptions(useTastikClient()));
}
