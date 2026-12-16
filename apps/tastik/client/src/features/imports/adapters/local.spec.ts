import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { listsQueryOptions } from "../../lists/lists.ts";
import { createLocalTastikClient, createLocalTastikWorld } from "../../lists/adapters/local.ts";
import { v4ActiveListsQueryOptions } from "../active-lists.ts";
import { importV4DataMutationOptions } from "../import-v4-data.ts";
import { v4ImportReceiptQueryOptions } from "../v4-import-receipt.ts";
import { testV4Import, v4Seed } from "./testing.ts";

testV4Import("in-memory v4 import", async (sources) => {
  const client = createLocalTastikClient({ ...sources, subscribed: false });
  return { client, subscribe: client.subscribe };
});

test("the same account on another device keeps the import and selection", async () => {
  const world = createLocalTastikWorld();
  const device = () =>
    createLocalTastikClient({ world, newAccountId: () => "owner", subscribed: false });
  const phone = device();
  await phone.importV4Data(v4Seed);
  await phone.setV4ActiveLists({ listIds: [] });
  const tablet = device();
  expect(await tablet.importV4Data(v4Seed)).toMatchObject({ alreadyImported: true });
  expect(await tablet.v4ActiveLists()).toEqual({ listIds: [] });
  const other = createLocalTastikClient({ world, account: "other@example.com" });
  expect(await other.v4ActiveLists()).toBeNull();
});

test("importing refreshes the cached receipt, lists and free selection", async () => {
  const client = createLocalTastikClient({ subscribed: false });
  const queryClient = new QueryClient();
  const receipt = v4ImportReceiptQueryOptions(client);
  const lists = listsQueryOptions(client);
  const active = v4ActiveListsQueryOptions(client);
  const watching = [
    new QueryObserver(queryClient, receipt).subscribe(() => {}),
    new QueryObserver(queryClient, lists).subscribe(() => {}),
    new QueryObserver(queryClient, active).subscribe(() => {}),
  ];
  await vi.waitFor(() => {
    expect(queryClient.getQueryState(receipt.queryKey)?.status).toBe("success");
    expect(queryClient.getQueryData(lists.queryKey)).toEqual([]);
    expect(queryClient.getQueryData(active.queryKey)).toBeNull();
  });
  expect(queryClient.getQueryData(receipt.queryKey)).toBeNull();

  await queryClient
    .getMutationCache()
    .build(queryClient, importV4DataMutationOptions(client))
    .execute(v4Seed);

  expect(queryClient.getQueryData(receipt.queryKey)).toMatchObject({ listsCount: 4 });
  expect(queryClient.getQueryData(lists.queryKey)).toHaveLength(4);
  const groceries = queryClient
    .getQueryData(lists.queryKey)
    ?.find((list) => list.kind === "stepper");
  expect(queryClient.getQueryData(active.queryKey)).toEqual({ listIds: [groceries?.id] });
  for (const stop of watching) stop();
  queryClient.clear();
});
