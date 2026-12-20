import { listSettingsFor, newListDefaults, type CreateList, type List } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { v4ActiveListsKey } from "../imports/active-lists.ts";
import { newListChange, settleNewList, showNewList, withdrawNewList } from "./keys.ts";

function created(input: CreateList): List {
  const createdAt = new Date().toISOString();
  return {
    id: input.id,
    name: input.name.trim(),
    kind: input.kind,
    icon: input.icon ?? newListDefaults.icon,
    color: input.color ?? newListDefaults.color,
    hideCheckboxes: input.hideCheckboxes ?? newListDefaults.hideCheckboxes,
    showTotal: input.showTotal ?? listSettingsFor(input.kind).showsTotalWhenNew,
    role: "owner",
    shared: false,
    itemCount: 0,
    doneCount: 0,
    createdAt,
    updatedAt: createdAt,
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

export function useCreateList() {
  return useMutation(createListMutationOptions(useTastikClient()));
}
