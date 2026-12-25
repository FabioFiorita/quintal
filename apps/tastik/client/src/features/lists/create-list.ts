import { newListRecord, type CreateList, type List } from "@tastik/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { v4ActiveListsKey } from "../imports/active-lists.ts";
import { newListChange, settleNewList, showNewList, withdrawNewList } from "./keys.ts";

function created(input: CreateList): List {
  return {
    ...newListRecord(input, new Date().toISOString()),
    name: input.name.trim(),
    role: "owner",
    shared: false,
    itemCount: 0,
    doneCount: 0,
  };
}

export function createListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...newListChange,
    mutationFn: (input: CreateList) => client.createList(input),
    onMutate: (input, { client: queryClient }) => showNewList(queryClient, () => created(input)),
    onError: (_error, { id }, started, { client: queryClient }) =>
      withdrawNewList(queryClient, started, id),
    onSuccess: (list, _input, started, { client: queryClient }) => {
      settleNewList(queryClient, started, list);
      return queryClient.invalidateQueries({ queryKey: v4ActiveListsKey });
    },
  });
}

export const useCreateList = tastik.change(createListMutationOptions);
