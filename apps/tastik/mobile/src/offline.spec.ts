import { createLocalTastikClient } from "@tastik/client/local";
import { createTastikQueryClient, sessionQueryOptions } from "@tastik/client";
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

const app = vi.hoisted(() => ({
  state: "active",
  listeners: new Set<(state: string) => void>(),
}));

vi.mock("react-native", () => ({
  AppState: {
    get currentState() {
      return app.state;
    },
    addEventListener: (_event: "change", listener: (state: string) => void) => {
      app.listeners.add(listener);
      return { remove: () => app.listeners.delete(listener) };
    },
  },
}));

function appBecomes(state: string) {
  app.state = state;
  for (const listener of app.listeners) listener(state);
}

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
  app.state = "active";
  onlineManager.setOnline(true);
});

test("starts offline when the phone has no connection", async () => {
  network.connected = false;
  const queryClient = createTastikQueryClient(createLocalTastikClient());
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

test("keeps an opened list on the phone for the next launch", async () => {
  const client = createLocalTastikClient();
  const list = await client.createList({ id: crypto.randomUUID(), name: "Trip", kind: "simple" });
  const first = createTastikQueryClient(client);
  await first.fetchQuery(sessionQueryOptions(client));
  await restored(first, true);
  first.setQueryData(["tastik", "lists", list.id], await client.getList(list.id));
  await vi.waitFor(() => expect([...network.stored.values()].join()).toContain("Trip"), {
    timeout: 3000,
  });

  const next = createTastikQueryClient(client);
  await restored(next, true);
  expect(next.getQueryData(["tastik", "lists", list.id])).toMatchObject({ name: "Trip" });
});

test("keeps the connection while a picker covers the app, then checks it when the app returns", async () => {
  followNetwork();
  appBecomes("background");
  for (const listener of network.listeners) listener({ isConnected: false });
  expect(onlineManager.isOnline()).toBe(true);
  network.connected = false;
  appBecomes("active");
  await vi.waitFor(() => expect(onlineManager.isOnline()).toBe(false));
});
