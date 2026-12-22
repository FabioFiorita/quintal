import {
  type CachedChange,
  changeCachedQuery,
  changesSending,
  restoreCachedQuery,
  retryTransient,
  settleCachedQuery,
  startCachedChange,
} from "@quintal/api/client";
import type { List, ListDetail, Lists } from "@tastik/contracts";
import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";

export const listsKey = ["tastik", "lists"] as const;

export const preferencesKey = ["tastik", "preferences"] as const;

export function listKey(listId: string) {
  return [...listsKey, listId] as const;
}

export function openListId(queryKey: QueryKey) {
  const [product, lists, listId] = queryKey;
  if (queryKey.length !== 3 || product !== listsKey[0] || lists !== listsKey[1]) return undefined;
  return typeof listId === "string" ? listId : undefined;
}

export interface CachedListChange {
  readonly detail: CachedChange<ListDetail>;
  readonly lists: CachedChange<Lists>;
}

type SummaryChange = (list: List) => List;

export function summaryOf({
  members: _members,
  items: _items,
  attachments: _attachments,
  tags: _tags,
  preferences: _preferences,
  ...summary
}: ListDetail): List {
  return summary;
}

function withSummary(lists: Lists, listId: string, change: SummaryChange): Lists {
  return lists.map((list) => (list.id === listId ? change(list) : list));
}

function countsOf(detail: ListDetail): SummaryChange {
  return (list) => ({
    ...list,
    itemCount: detail.itemCount,
    doneCount: detail.doneCount,
    updatedAt: detail.updatedAt,
  });
}

function isLoading(queryClient: QueryClient, queryKey: QueryKey) {
  return queryClient.isFetching({ queryKey, exact: true }) > 0;
}

export function reloadIfCancelled(queryClient: QueryClient, listId: string) {
  if (isLoading(queryClient, listKey(listId)) || isLoading(queryClient, listsKey)) {
    refreshListLater(queryClient, listId);
  }
}

export async function changeCachedList(
  queryClient: QueryClient,
  listId: string,
  change: (detail: ListDetail) => ListDetail,
  changeSummary?: SummaryChange,
): Promise<CachedListChange> {
  reloadIfCancelled(queryClient, listId);
  const detail = await changeCachedQuery(queryClient, listKey(listId), change);
  const changed = queryClient.getQueryData<ListDetail>(listKey(listId));
  const summary = changeSummary ?? (changed ? countsOf(changed) : undefined);
  const lists = await changeCachedQuery<Lists>(queryClient, listsKey, (lists) =>
    summary ? withSummary(lists, listId, summary) : lists,
  );
  return { detail, lists };
}

export function restoreCachedList(
  queryClient: QueryClient,
  listId: string,
  change: CachedListChange | undefined,
) {
  restoreCachedQuery(queryClient, listKey(listId), change?.detail);
  restoreCachedQuery(queryClient, listsKey, change?.lists);
}

function settleCached<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  before: CachedChange<Data> | undefined,
  change: (data: Data) => Data,
) {
  const data = queryClient.getQueryData<Data>(queryKey);
  if (data !== undefined) settleCachedQuery(queryClient, queryKey, before, change(data));
}

export function settleCachedList(
  queryClient: QueryClient,
  listId: string,
  before: CachedListChange | undefined,
  change: (detail: ListDetail) => ListDetail,
  changeSummary?: SummaryChange,
) {
  settleCached(queryClient, listKey(listId), before?.detail, change);
  const detail = queryClient.getQueryData<ListDetail>(listKey(listId));
  const summary = changeSummary ?? (detail ? countsOf(detail) : undefined);
  if (summary) {
    settleCached<Lists>(queryClient, listsKey, before?.lists, (lists) =>
      withSummary(lists, listId, summary),
    );
  }
}

export function settleListChange(
  queryClient: QueryClient,
  listId: string,
  before: CachedListChange | undefined,
  change: (detail: ListDetail) => ListDetail,
) {
  const cached = queryClient.getQueryData(listKey(listId)) !== undefined;
  const sameAccount =
    before?.detail.accountChanges === startCachedChange(queryClient).accountChanges;
  if (cached && sameAccount) settleCachedList(queryClient, listId, before, change);
  else refreshListLater(queryClient, listId);
}

export function undoListChange(
  queryClient: QueryClient,
  listId: string,
  before: CachedListChange | undefined,
) {
  restoreCachedList(queryClient, listId, before);
  refreshListLater(queryClient, listId);
}

export function settleCachedLists(
  queryClient: QueryClient,
  before: CachedChange<Lists> | undefined,
  change: (lists: Lists) => Lists,
) {
  settleCached(queryClient, listsKey, before, change);
}

export function withoutList(listId: string) {
  return (lists: Lists): Lists => lists.filter(({ id }) => id !== listId);
}

export function hideCachedList(queryClient: QueryClient, listId: string) {
  reloadIfCancelled(queryClient, listId);
  return changeCachedQuery<Lists>(queryClient, listsKey, withoutList(listId));
}

export function restoreHiddenList(
  queryClient: QueryClient,
  before: CachedChange<Lists> | undefined,
) {
  restoreCachedQuery(queryClient, listsKey, before);
}

export function withListAdded(added: List) {
  return (lists: Lists): Lists => [added, ...lists.filter((list) => list.id !== added.id)];
}

export function showNewList(
  queryClient: QueryClient,
  added: (lists: Lists) => List | undefined,
): Promise<CachedChange<Lists>> {
  const cancelled = isLoading(queryClient, listsKey);
  return changeCachedQuery<Lists>(queryClient, listsKey, (lists) => {
    const list = added(lists);
    if (list && cancelled) refreshListLater(queryClient, list.id);
    return list ? withListAdded(list)(lists) : lists;
  });
}

export function withdrawNewList(
  queryClient: QueryClient,
  started: CachedChange<Lists> | undefined,
  listId: string,
) {
  settleCachedLists(queryClient, started, withoutList(listId));
  void queryClient.invalidateQueries({ queryKey: listsKey, exact: true });
}

export function settleNewList(
  queryClient: QueryClient,
  started: CachedChange<Lists> | undefined,
  list: List,
) {
  settleCachedLists(queryClient, started, withListAdded(list));
  void queryClient.invalidateQueries({ queryKey: listKey(list.id), exact: true });
  if (staleListsOf(queryClient).delete(list.id)) {
    void queryClient.invalidateQueries({ queryKey: listsKey, exact: true });
  }
}

export function refreshLists(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: listsKey });
}

function refreshListsLeftStale(
  _data: unknown,
  _error: unknown,
  _variables: unknown,
  _before: unknown,
  { client }: { client: QueryClient },
) {
  refreshStaleLists(client);
}

export const itemChange = {
  mutationKey: ["tastik", "item-change"],
  scope: { id: "tastik-item-change" },
  onSettled: refreshListsLeftStale,
} as const;

export const addItemChange = {
  ...itemChange,
  mutationKey: [...itemChange.mutationKey, "add"],
  retry: retryTransient,
} as const;

export const updateItemChange = {
  ...itemChange,
  mutationKey: [...itemChange.mutationKey, "update"],
  retry: retryTransient,
} as const;

export const moveItemChange = {
  ...itemChange,
  mutationKey: [...itemChange.mutationKey, "move"],
} as const;

export const smartAddChange = {
  mutationKey: ["tastik", "smart-add"],
} as const;

export const listChange = {
  mutationKey: ["tastik", "list-change"],
  onSettled: refreshListsLeftStale,
} as const;

export const newListChange = {
  mutationKey: ["tastik", "new-list"],
} as const;

export function changedListId(variables: unknown) {
  if (typeof variables === "string") return variables;
  if (typeof variables === "object" && variables !== null && "listId" in variables) {
    return variables.listId;
  }
  return undefined;
}

function idIn(value: unknown) {
  return typeof value === "object" && value !== null && "id" in value ? value.id : undefined;
}

function changedItemId(variables: unknown) {
  if (typeof variables !== "object" || variables === null) return undefined;
  if ("item" in variables) return idIn(variables.item);
  if ("copy" in variables) return idIn(variables.copy);
  return "itemId" in variables ? variables.itemId : undefined;
}

export function listChangesSending(queryClient: QueryClient, listId?: string) {
  const isFor =
    listId === undefined ? undefined : (variables: unknown) => changedListId(variables) === listId;
  return (
    changesSending(queryClient, itemChange.mutationKey, isFor) +
    changesSending(queryClient, listChange.mutationKey, isFor)
  );
}

export function isLastChangeTo(queryClient: QueryClient, listId: string) {
  return listChangesSending(queryClient, listId) <= 1;
}

export function isLastChangeToItem(queryClient: QueryClient, listId: string, itemId: string) {
  const isFor = (variables: unknown) =>
    changedListId(variables) === listId && changedItemId(variables) === itemId;
  return changesSending(queryClient, itemChange.mutationKey, isFor) <= 1;
}

const staleLists = new WeakMap<QueryClient, Set<string>>();

function staleListsOf(queryClient: QueryClient) {
  const stale = staleLists.get(queryClient) ?? new Set<string>();
  staleLists.set(queryClient, stale);
  return stale;
}

export function refreshListLater(queryClient: QueryClient, listId: string) {
  staleListsOf(queryClient).add(listId);
}

export function refreshListNow(queryClient: QueryClient, listId: string) {
  void queryClient.invalidateQueries({ queryKey: listKey(listId) });
  void queryClient.invalidateQueries({ queryKey: listsKey, exact: true });
}

function refreshStaleLists(queryClient: QueryClient) {
  if (listChangesSending(queryClient) > 1) return;
  const stale = staleListsOf(queryClient);
  for (const listId of stale) refreshListNow(queryClient, listId);
  stale.clear();
}

export function reloadsUnlessChanging(queryClient: QueryClient) {
  return ({ queryKey }: Query) => {
    const listId = openListId(queryKey);
    if (listChangesSending(queryClient, listId) === 0) return true;
    if (listId !== undefined) refreshListLater(queryClient, listId);
    return false;
  };
}
