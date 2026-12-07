import { memoryStorage } from "@quintal/onboarding/client";
import { QueryClient } from "@tanstack/react-query";
import type { CreateStarterList } from "@tastik/contracts";
import { expect, test } from "vitest";
import { TastikApiError } from "../../errors.ts";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { listKey } from "../lists/keys.ts";
import {
  madeStarterListQueryOptions,
  makeSavedStarterList,
  starterListOnDevice,
} from "./starter-list.ts";

const groceries: CreateStarterList = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Groceries",
  kind: "stepper",
  icon: "cart",
  color: "green",
  items: [
    { name: "Milk", count: 2 },
    { name: "Oat milk", count: 1 },
  ],
};

function setup() {
  const client = createLocalTastikClient({ subscribed: false });
  const device = starterListOnDevice(memoryStorage());
  return { client, device };
}

test("a purchase that completes while the app is closed: the next open makes the saved list once and forgets it", async () => {
  const { client, device } = setup();
  await device.save(groceries);
  client.subscribe();
  const made = await makeSavedStarterList(client, device);
  expect(made?.items.map((item) => item.name)).toEqual(["Milk", "Oat milk"]);
  expect(await device.saved()).toBeNull();
  expect(await makeSavedStarterList(client, device)).toBeUndefined();
  expect(await client.listLists()).toHaveLength(1);
});

test("before the purchase, the edited list stays on the device and nothing reaches the account", async () => {
  const { client, device } = setup();
  await device.save(groceries);
  await expect(makeSavedStarterList(client, device)).rejects.toThrow();
  expect(await device.saved()).toEqual(groceries);
  expect(await client.listLists()).toEqual([]);
});

test("a request that fails keeps the list on the device, and the next open makes it once", async () => {
  const { client, device } = setup();
  await device.save(groceries);
  client.subscribe();
  client.failNext("createStarterList", new TypeError("Network request failed"));
  await expect(makeSavedStarterList(client, device)).rejects.toThrow("Network request failed");
  expect(await device.saved()).toEqual(groceries);
  expect((await makeSavedStarterList(client, device))?.name).toBe("Groceries");
  expect(await client.listLists()).toHaveLength(1);
});

test("an answer lost after the account made the list: the next open gets the same list back", async () => {
  const { client, device } = setup();
  await device.save(groceries);
  client.subscribe();
  const madeBeforeTheAnswerWasLost = await client.createStarterList(groceries);
  expect(await makeSavedStarterList(client, device)).toEqual(madeBeforeTheAnswerWasLost);
  expect(await device.saved()).toBeNull();
  expect(await client.listLists()).toHaveLength(1);
});

test("a starter list the account made and then deleted is forgotten, not made again", async () => {
  const { client, device } = setup();
  client.subscribe();
  const first = await client.createStarterList(groceries);
  await client.deleteList(first.id);
  await device.save({ ...groceries, id: "00000000-0000-4000-8000-0000000000a2" });
  expect(await makeSavedStarterList(client, device)).toBeUndefined();
  expect(await device.saved()).toBeNull();
  expect(await client.listLists()).toEqual([]);
});

test("a saved list that no longer reads is dropped", async () => {
  const storage = memoryStorage();
  await storage.setItem("onboarding.tastik_first_run.starter_list", "{ not json");
  expect(await starterListOnDevice(storage).saved()).toBeNull();
});

test("a list the account would refuse is refused while it is being edited, and the last good copy stays", async () => {
  const { device } = setup();
  await device.save(groceries);
  await expect(device.save({ ...groceries, name: "G".repeat(121) })).rejects.toThrow();
  await expect(
    device.save({ ...groceries, items: Array.from({ length: 5_001 }, () => ({ name: "Milk" })) }),
  ).rejects.toThrow();
  expect(await device.saved()).toEqual(groceries);
});

test("after the purchase, the list is made once and is ready to open", async () => {
  const { client, device } = setup();
  const queryClient = new QueryClient();
  await device.save(groceries);
  client.subscribe();
  const options = madeStarterListQueryOptions(client, queryClient, device, "account");
  const made = await queryClient.fetchQuery(options);
  expect(queryClient.getQueryData(listKey(made!.id))).toEqual(made);
  await queryClient.resetQueries({ queryKey: options.queryKey });
  expect(await queryClient.fetchQuery(options)).toBeNull();
  expect(await client.listLists()).toHaveLength(1);
});

test("a list the account can never make is forgotten instead of tried on every open", async () => {
  const { client, device } = setup();
  const queryClient = new QueryClient();
  await device.save(groceries);
  client.subscribe();
  client.failNext("createStarterList", new TastikApiError(400, { error: "invalid_input" }));
  const options = madeStarterListQueryOptions(client, queryClient, device, "account");
  await expect(queryClient.fetchQuery(options)).rejects.toThrow("invalid_input");
  expect(await device.saved()).toBeNull();
  expect(await client.listLists()).toEqual([]);
});
