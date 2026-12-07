import { appVersionGate } from "@quintal/api/client";
import { memorySessionStore } from "@quintal/auth/client";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import { onlineManager } from "@tanstack/react-query";
import { createTestApp } from "@tastik/server/testing";
import { afterEach, expect, test, vi } from "vitest";
import { sessionKey } from "../account/session.ts";
import { createTastikClient } from "../lists/adapters/http.ts";
import { updateItemMutationOptions } from "../lists/update-item.ts";
import { keepOffline } from "./persist.ts";
import { createTastikQueryClient } from "./query-client.ts";
import { memoryOfflineStorage } from "./testing.ts";

afterEach(() => onlineManager.setOnline(true));

test("PLT-17: a tick made offline stays on the phone while an update is required, and is sent once the app is updated", async () => {
  const server = await createTestApp({ appVersion: { version: "5.1.0", minimum: "5.1.0" } });
  try {
    const session = memorySessionStore();
    const build = (version: string) => {
      const gate = appVersionGate(version, { send: server.fetch });
      const client = createTastikClient("http://tastik.test", {
        fetch: gate.fetch,
        session,
        newId: () => crypto.randomUUID(),
      });
      return { gate, client };
    };
    const updated = build("5.1.0").client;
    await updated.signUp({ email: "ana@example.com", password: "correct horse battery" });
    const list = await updated.createList({
      id: crypto.randomUUID(),
      name: "Packing",
      kind: "simple",
    });
    const item = await updated.createItem(list.id, { id: crypto.randomUUID(), name: "Passport" });

    const old = build("5.0.0");
    const storage = memoryOfflineStorage();
    const queryClient = createTastikQueryClient(old.client);
    queryClient.mount();
    queryClient.setQueryData(sessionKey, await updated.session());
    onlineManager.setOnline(false);
    const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
    const tick = queryClient
      .getMutationCache()
      .build(queryClient, updateItemMutationOptions(old.client))
      .execute({ listId: list.id, itemId: item.id, changes: { done: true } });
    void tick.catch(() => undefined);
    await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));

    onlineManager.setOnline(true);
    await vi.waitFor(() => expect(old.gate.updateRequired()).toBe(true));
    expect(storage.saved()?.clientState.mutations).toMatchObject([
      { state: { status: "pending" } },
    ]);
    stop();
    queryClient.unmount();
    queryClient.clear();

    const reopened = createTastikQueryClient(updated);
    const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
    await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
    stopReopened();
    expect((await updated.getList(list.id)).items).toMatchObject([{ id: item.id, done: true }]);
  } finally {
    await server.dispose();
  }
});

test("PLT-17: an old build asked to update can still sign out and delete the account on the server", async () => {
  const server = await createTestApp({ appVersion: { version: "5.1.0", minimum: "5.1.0" } });
  try {
    const session = memorySessionStore();
    const build = (version: string) => {
      const gate = appVersionGate(version, { open: accountRecoveryPaths, send: server.fetch });
      const client = createTastikClient("http://tastik.test", {
        fetch: gate.fetch,
        session,
        newId: () => crypto.randomUUID(),
      });
      return { gate, client };
    };
    const updated = build("5.1.0").client;
    const old = build("5.0.0");
    await updated.signUp({ email: "ana@example.com", password: "correct horse battery" });
    void old.client.listLists().catch(() => undefined);
    await vi.waitFor(() => expect(old.gate.updateRequired()).toBe(true));
    await old.client.signOut();
    expect(await server.rowsIn("session")).toBe(0);

    await updated.signIn({ email: "ana@example.com", password: "correct horse battery" });
    await old.client.deleteAccount();
    expect(await server.rowsIn("user")).toBe(0);
  } finally {
    await server.dispose();
  }
});
