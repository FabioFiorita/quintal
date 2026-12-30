import { memoryStorage } from "@quintal/api/client/local";
import { QueryClient } from "@tanstack/react-query";
import type { CreateStarterList } from "@tastik/contracts";
import { expect, test } from "vitest";
import { TastikApiError } from "../../product.ts";
import { testTastik } from "../../testing.ts";
import {
  madeStarterListQueryOptions,
  makeSavedStarterList,
  firstRunOnDevice,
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

async function setup() {
  const client = await testTastik({ subscribed: false });
  const device = firstRunOnDevice(memoryStorage()).starterList;
  return { client, device };
}

test("before the purchase, the edited list stays on the device and nothing reaches the account", async () => {
  const { client, device } = await setup();
  await device.save(groceries);
  await expect(makeSavedStarterList(client, device)).rejects.toThrow();
  expect(await device.saved()).toEqual(groceries);
  expect(await client.listLists()).toEqual([]);
});

test("a starter list the account made and then deleted is forgotten, not made again", async () => {
  const { client, device } = await setup();
  await client.subscribe();
  const first = await client.createStarterList(groceries);
  await client.deleteList(first.id);
  await device.save({ ...groceries, id: "00000000-0000-4000-8000-0000000000a2" });
  expect(await makeSavedStarterList(client, device)).toBeUndefined();
  expect(await device.saved()).toBeNull();
  expect(await client.listLists()).toEqual([]);
});

test("a saved list that no longer reads is dropped", async () => {
  const storage = memoryStorage();
  storage.setItem("onboarding.tastik_first_run.starter_list", "{ not json");
  expect(await firstRunOnDevice(storage).starterList.saved()).toBeNull();
});

test("a list the account can never make is forgotten instead of tried on every open", async () => {
  const { client, device } = await setup();
  const queryClient = new QueryClient();
  await device.save(groceries);
  await client.subscribe();
  client.failNext("createStarterList", new TastikApiError(400, { error: "invalid_input" }));
  const options = madeStarterListQueryOptions(client, queryClient, device, "account");
  await expect(queryClient.query(options)).rejects.toThrow("invalid_input");
  expect(await device.saved()).toBeNull();
  expect(await client.listLists()).toEqual([]);
});
