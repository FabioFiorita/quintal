import type { CreateList } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { newListChange, refreshLists } from "./keys.ts";

export function createListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...newListChange,
    mutationFn: (input: CreateList) => client.createList(input),
    onSuccess: async (_list, _input, _result, { client: queryClient }) => refreshLists(queryClient),
  });
}

export function useCreateList() {
  return useMutation(createListMutationOptions(useTastikClient()));
}
