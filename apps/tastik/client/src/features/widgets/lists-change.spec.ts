import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { changeNameMutationOptions } from "../account/change-name.ts";
import { sessionQueryOptions } from "../account/session.ts";
import { signOutMutationOptions } from "../account/sign-out.ts";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { createListMutationOptions } from "../lists/create-list.ts";
import { listsQueryOptions } from "../lists/lists.ts";
import { updateItemMutationOptions } from "../lists/update-item.ts";
import { createTastikQueryClient } from "../offline/query-client.ts";
import { onListsChange } from "./lists-change.ts";

let client: ReturnType<typeof createLocalTastikClient>;
let queryClient: QueryClient;
const refresh = vi.fn<() => void>();

beforeEach(async () => {
  client = createLocalTastikClient({
    lists: [{ name: "Groceries", kind: "simple", items: [{ name: "Milk" }] }],
  });
  queryClient = createTastikQueryClient(client);
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient.fetchQuery(listsQueryOptions(client));
  refresh.mockClear();
  onListsChange(client, queryClient, refresh);
});

afterEach(() => queryClient.clear());

test("WGT-1: ticking an item or making a list refreshes the widget once", async () => {
  const [list] = await client.listLists();
  const [milk] = (await client.getList(list!.id)).items;
  await new MutationObserver(queryClient, updateItemMutationOptions(client)).mutate({
    listId: list!.id,
    itemId: milk!.id,
    changes: { done: true },
  });
  expect(refresh).toHaveBeenCalledTimes(1);
  await new MutationObserver(queryClient, createListMutationOptions(client)).mutate({
    id: client.newId(),
    name: "Trip",
    kind: "simple",
  });
  expect(refresh).toHaveBeenCalledTimes(2);
});

test("WGT-1: lists read again after someone else changed them, or after an import, refresh the widget", async () => {
  await queryClient.invalidateQueries(listsQueryOptions(client));
  await queryClient.fetchQuery(listsQueryOptions(client));
  expect(refresh).toHaveBeenCalledTimes(1);
});

test("WGT-1: signing out refreshes the widget, so it clears, and a new account name doesn't", async () => {
  await new MutationObserver(queryClient, changeNameMutationOptions(client)).mutate({
    name: "Ana",
  });
  expect(refresh).not.toHaveBeenCalled();
  await new MutationObserver(queryClient, signOutMutationOptions(client)).mutate();
  expect(refresh).toHaveBeenCalledTimes(1);
});
