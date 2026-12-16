import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import {
  isV4FreeKind,
  v4FreeLimits,
  type ListDetail,
  type Lists,
  type V4ActiveLists,
} from "@tastik/contracts";
import {
  onlineManager,
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { TastikApiError } from "../../errors.ts";
import { listsKey, listKey } from "../lists/keys.ts";
import { subscriptionQueryOptions, useSubscription } from "../subscription/subscription.ts";

export const v4ActiveListsKey = ["tastik", "v4-active-lists"] as const;

export function v4ItemCount(lists: Lists, listIds: readonly string[]) {
  return lists.reduce(
    (total, list) => (listIds.includes(list.id) ? total + list.itemCount : total),
    0,
  );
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
    cache.getQueryData(subscriptionQueryOptions(client).queryKey)?.active !== false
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
  const subscription = useSubscription();
  const enabled = subscription.data?.active === false;
  const query = useQuery({ ...v4ActiveListsQueryOptions(useTastikClient()), enabled });
  return { ...query, data: enabled ? query.data : undefined };
}

export function useSetV4ActiveLists() {
  const client = useTastikClient();
  return useMutation({
    mutationFn: (input: V4ActiveLists) => client.setV4ActiveLists(input),
    onMutate: (_input, { client: cache }) => startCachedChange(cache),
    onSuccess: (result, _input, started, { client: cache }) => {
      settleCachedQuery(cache, v4ActiveListsKey, started, result);
    },
  });
}
