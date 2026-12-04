import { createLocalCapshugClient } from "@capshug/client/local";
import {
  createCapshugQueryClient,
  medicinesQueryOptions,
  sessionQueryOptions,
} from "@capshug/client";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { followNetwork, restoreOffline } from "./offline.ts";

const network = vi.hoisted(() => ({
  connected: true,
  stops: [] as (() => void)[],
  listeners: new Set<(state: { isConnected: boolean }) => void>(),
  stored: new Map<string, string>(),
}));

vi.mock("expo-network", () => ({
  getNetworkStateAsync: async () => ({ isConnected: network.connected }),
  addNetworkStateListener: (listener: (state: { isConnected: boolean }) => void) => {
    network.listeners.add(listener);
    return { remove: () => network.listeners.delete(listener) };
  },
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => network.stored.get(key) ?? null,
    setItem: async (key: string, value: string) => void network.stored.set(key, value),
    removeItem: async (key: string) => void network.stored.delete(key),
  },
}));

async function restored(queryClient: QueryClient, keepsData: boolean) {
  const stop = await restoreOffline(queryClient, keepsData);
  if (stop) network.stops.push(stop);
}

afterEach(() => {
  for (const stop of network.stops.splice(0)) stop();
  network.connected = true;
  network.stored.clear();
  onlineManager.setOnline(true);
});

test("starts offline when the phone has no connection", async () => {
  network.connected = false;
  const queryClient = createCapshugQueryClient(
    createLocalCapshugClient({ newId: () => crypto.randomUUID() }),
  );
  await restored(queryClient, false);
  expect(onlineManager.isOnline()).toBe(false);
});

test("follows the phone going offline and back", () => {
  followNetwork();
  for (const listener of network.listeners) listener({ isConnected: false });
  expect(onlineManager.isOnline()).toBe(false);
  for (const listener of network.listeners) listener({ isConnected: true });
  expect(onlineManager.isOnline()).toBe(true);
});

test("keeps the medicines on the phone for the next launch", async () => {
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
  const first = createCapshugQueryClient(client);
  await first.fetchQuery(sessionQueryOptions(client));
  await restored(first, true);
  await first.fetchQuery(medicinesQueryOptions(client));
  await vi.waitFor(() => expect([...network.stored.values()].join()).toContain("Losartana"), {
    timeout: 3000,
  });

  const next = createCapshugQueryClient(client);
  await restored(next, true);
  expect(next.getQueryData(medicinesQueryOptions(client).queryKey)).toMatchObject([
    { name: "Losartana" },
  ]);
});
