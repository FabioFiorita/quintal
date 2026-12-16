import type { List, ListDetail, ListKind, UpdateList } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted, withKind } from "./items.ts";
import {
  type CachedListChange,
  changeCachedList,
  isLastChangeTo,
  listChange,
  refreshListLater,
  settleCachedList,
  undoListChange,
} from "./keys.ts";

export interface UpdateListVariables {
  readonly listId: string;
  readonly changes: UpdateList;
}

export function listEdits(editing: ListDetail, next: UpdateList): UpdateList {
  const changed = <Value>(after: Value, before: Value) => (after === before ? undefined : after);
  return {
    name: changed(next.name, editing.name),
    kind: changed(next.kind, editing.kind),
    icon: changed(next.icon, editing.icon),
    color: changed(next.color, editing.color),
    hideCheckboxes: changed(next.hideCheckboxes, editing.hideCheckboxes),
    showTotal: changed(next.showTotal, editing.showTotal),
  };
}

function changedList<Entry extends List>(list: Entry, changes: UpdateList): Entry {
  const defined = Object.entries(changes).filter(([, value]) => value !== undefined);
  return { ...list, ...Object.fromEntries(defined) };
}

function convertedItems(detail: ListDetail, kind: ListKind | undefined): ListDetail {
  if (kind === undefined || kind === detail.kind || kind === "multi") return detail;
  return counted({ ...detail, items: detail.items.map((item) => withKind(item, kind)) });
}

function kindBefore(listId: string, before: CachedListChange | undefined) {
  return (
    before?.detail.previous?.kind ?? before?.lists.previous?.find(({ id }) => id === listId)?.kind
  );
}

export function updateListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    scope: { id: "tastik-update-list" },
    mutationFn: ({ listId, changes }: UpdateListVariables) => client.updateList(listId, changes),
    onMutate: ({ listId, changes }, { client: queryClient }) =>
      changeCachedList(
        queryClient,
        listId,
        (detail) => changedList(convertedItems(detail, changes.kind), changes),
        (list) => changedList(list, changes),
      ),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (updated, { listId }, before, { client: queryClient }) => {
      const last = isLastChangeTo(queryClient, listId);
      if (last) {
        settleCachedList(
          queryClient,
          listId,
          before,
          (detail) => ({ ...detail, ...updated }),
          () => updated,
        );
      }
      if (!last || kindBefore(listId, before) !== updated.kind) {
        refreshListLater(queryClient, listId);
      }
    },
  });
}

export function useUpdateList() {
  return useMutation(updateListMutationOptions(useTastikClient()));
}
