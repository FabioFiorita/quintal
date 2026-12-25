import { sortedLists, type AccountPreferences, type List } from "@tastik/contracts";
import { tastik } from "../../product.ts";
import { listsKey } from "./keys.ts";

export const [listsQueryOptions, useLists] = tastik.query(listsKey, (client, signal) =>
  client.listLists(signal),
);

export function lastOpenList(lists: readonly List[], { lastListId }: AccountPreferences) {
  return lists.find(({ id }) => id === lastListId)?.id;
}

export function listToOpen(lists: readonly List[], preferences: AccountPreferences) {
  return lastOpenList(lists, preferences) ?? sortedLists(lists, preferences.listSort)[0]?.id;
}
