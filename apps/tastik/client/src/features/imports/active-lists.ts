import { settleCachedQuery, startCachedChange, useChange, inNoLine } from "@quintal/api/client";
import {
  isV4FreeKind,
  v4FreeLimits,
  type ListDetail,
  type Lists,
  type V4ActiveLists,
} from "@tastik/contracts";
import { onlineManager, type QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { TastikClient } from "../../client.ts";
import { tastik, TastikApiError, useTastikClient } from "../../product.ts";
import { listsKey, listKey } from "../lists/keys.ts";

export const v4ActiveListsKey = ["tastik", "v4-active-lists"] as const;

function v4ItemCount(lists: Lists, listIds: readonly string[]) {
  return lists.reduce(
    (total, list) => (listIds.includes(list.id) ? total + list.itemCount : total),
    0,
  );
}

export function v4TooManyItems(lists: Lists, listIds: readonly string[]) {
  return v4ItemCount(lists, listIds) > v4FreeLimits.items;
}

export function v4Editing(
  active: V4ActiveLists | null | undefined,
  lists: Lists,
  detail: ListDetail,
) {
  if (!active || detail.role !== "owner") return undefined;
  if (!active.listIds.includes(detail.id)) return "inactive";
  const count = v4ItemCount(lists, active.listIds);
  if (count > v4FreeLimits.items || detail.tags.length > v4FreeLimits.tags) return "reduce";
  return count === v4FreeLimits.items ? "full" : "editing";
}

export function checkOfflineV4Change(
  cache: QueryClient,
  client: TastikClient,
  id: string,
  action: "add" | "update",
) {
  if (
    onlineManager.isOnline() ||
    cache.getQueryData(tastik.subscriptionQueryOptions(client).queryKey)?.active !== false
  )
    return;
  const detail = cache.getQueryData<ListDetail>(listKey(id));
  if (!detail) return;
  const access = v4Editing(
    cache.getQueryData<V4ActiveLists | null>(v4ActiveListsKey),
    cache.getQueryData<Lists>(listsKey) ?? [detail],
    detail,
  );
  if (access === "inactive" || access === "reduce" || (action === "add" && access === "full")) {
    throw new TastikApiError(402, { error: "subscription_required" });
  }
}

export function v4ListChoices(lists: Lists) {
  return lists.filter((list) => list.role === "owner" && isV4FreeKind(list.kind));
}

export function v4ActiveListsQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: v4ActiveListsKey,
    queryFn: ({ signal }) => client.v4ActiveLists(signal),
  });
}

export function useV4ActiveLists() {
  const subscription = tastik.useSubscription();
  const enabled = subscription.data?.active === false;
  const query = useQuery({ ...v4ActiveListsQueryOptions(useTastikClient()), enabled });
  return { ...query, data: enabled ? query.data : undefined };
}

export function useCanCustomize(list?: ListDetail) {
  return !useV4ActiveLists().data || list?.role === "editor";
}

function useSetV4ActiveLists() {
  const client = useTastikClient();
  return useChange({
    ...inNoLine,
    mutationFn: (input: V4ActiveLists) => client.setV4ActiveLists(input),
    onMutate: (_input, { client: cache }) => startCachedChange(cache),
    onSuccess: (result, _input, started, { client: cache }) => {
      settleCachedQuery(cache, v4ActiveListsKey, started, result);
    },
  });
}

export function useFreeListChoice(lists: Lists, active: readonly string[]) {
  const saving = useSetV4ActiveLists();
  const [draft, setDraft] = useState<readonly string[]>();
  const selected = draft ?? active;
  const full = selected.length >= v4FreeLimits.lists;
  const items = v4ItemCount(lists, selected);
  const close = () => setDraft(undefined);
  return {
    open: draft !== undefined,
    start: () => {
      saving.reset();
      setDraft(active);
    },
    close,
    choices: lists.map((list) => {
      const chosen = selected.includes(list.id);
      return {
        list,
        chosen,
        disabled: saving.isPending || (!chosen && full),
        choose: (on: boolean) =>
          setDraft(on ? [...selected, list.id] : selected.filter((id) => id !== list.id)),
      };
    }),
    usage: { lists: selected.length, items },
    tooManyItems: v4TooManyItems(lists, selected),
    save: () => saving.mutate({ listIds: [...selected] }, { onSuccess: close }),
    saving: saving.isPending,
    failed: saving.isError,
  };
}
