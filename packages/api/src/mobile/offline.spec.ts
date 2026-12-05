import { onlineManager, QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { followNetwork, restoreOffline } from "./offline.ts";

const network = vi.hoisted(() => ({
  connected: true,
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

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => network.stored.get(key) ?? null,
    setItem: async (key: string, value: string) => void network.stored.set(key, value),
    removeItem: async (key: string) => void network.stored.delete(key),
  },
}));

function phoneConnects(isConnected: boolean) {
  for (const listener of network.listeners) listener({ isConnected });
}

function appBecomes(state: string) {
  app.state = state;
  for (const listener of app.listeners) listener(state);
}

afterEach(() => {
  network.connected = true;
  network.stored.clear();
  app.state = "active";
  onlineManager.setOnline(true);
});

test("starts offline when the phone has no connection", async () => {
  network.connected = false;
  await restoreOffline(new QueryClient());
  expect(onlineManager.isOnline()).toBe(false);
});

test("follows the phone going offline and back", () => {
  followNetwork();
  phoneConnects(false);
  expect(onlineManager.isOnline()).toBe(false);
  phoneConnects(true);
  expect(onlineManager.isOnline()).toBe(true);
});

test("keeps the connection while a picker covers the app, then checks it when the app returns", async () => {
  followNetwork();
  appBecomes("background");
  phoneConnects(false);
  expect(onlineManager.isOnline()).toBe(true);
  network.connected = false;
  appBecomes("active");
  await vi.waitFor(() => expect(onlineManager.isOnline()).toBe(false));
});

test("keeps the product's data in the phone's storage when the app keeps data", async () => {
  const queryClient = new QueryClient();
  const stop = vi.fn();
  const kept = await restoreOffline(queryClient, async (kept, storage) => {
    expect(kept).toBe(queryClient);
    await storage.setItem("product-offline", "kept");
    return stop;
  });
  expect(kept).toBe(stop);
  expect(network.stored.get("product-offline")).toBe("kept");
});

test("keeps nothing on the phone when the app doesn't keep data", async () => {
  expect(await restoreOffline(new QueryClient())).toBeUndefined();
  expect(network.stored.size).toBe(0);
});
