import { memoryOfflineStorage } from "@quintal/api/client/testing";
import { createTestApp } from "@capshug/server/testing";
import { appVersionGate } from "@quintal/api/client";
import { openToOldVersions } from "@capshug/contracts";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import { memorySessionStore } from "@quintal/auth/client";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { capshug } from "../../product.ts";
import { dayQueryOptions } from "../doses/day.ts";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { createCapshugClient } from "../medicines/adapters/http.ts";
import { daily } from "../medicines/adapters/testing.ts";
import { createCapshugQueryClient, keepOffline } from "./query-client.ts";

const today = "2026-12-04";

afterEach(() => onlineManager.setOnline(true));

test("PLT-16: a dose taken offline stays on the phone while an update is required, and is sent once the app is updated", async () => {
  const server = await createTestApp({
    now: () => "2026-12-04T10:00:00.000Z",
    appVersion: { version: "6.1.0", minimum: "6.1.0" },
  });
  try {
    const session = memorySessionStore();
    const build = (version: string) => {
      const gate = appVersionGate(version, { send: server.fetch });
      const client = createCapshugClient("http://capshug.test", {
        fetch: gate.fetch,
        session,
        language: "en",
        newId: () => crypto.randomUUID(),
        timeZone: () => "America/Sao_Paulo",
      });
      return { gate, client };
    };
    const updated = build("6.1.0").client;
    await updated.signUp({ email: "ana@example.com", password: "correct horse battery" });
    await updated.createMedicine({
      id: updated.newId(),
      name: "Losartana",
      form: "pill",
      stock: 10,
      schedules: [daily(updated.newId(), ["08:00"])],
    });
    const day = await updated.day(today);
    const [morning] = day.groups.flatMap(({ doses }) => doses);

    const old = build("6.0.0");
    const storage = memoryOfflineStorage("capshug");
    const queryClient = createCapshugQueryClient(old.client);
    queryClient.mount();
    queryClient.setQueryData(
      capshug.sessionQueryOptions(old.client).queryKey,
      await updated.session(),
    );
    queryClient.setQueryData(dayQueryOptions(old.client, today).queryKey, day);
    onlineManager.setOnline(false);
    const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
    const takenAt = "2026-12-04T09:30:00.000Z";
    void queryClient
      .getMutationCache()
      .build(queryClient, takeDosesMutationOptions(old.client))
      .execute({ doses: [{ id: morning!.id, version: morning!.version }], takenAt })
      .catch(() => undefined);
    await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));

    onlineManager.setOnline(true);
    await vi.waitFor(() => expect(old.gate.updateRequired()).toBe(true));
    expect(storage.saved()?.clientState.mutations).toMatchObject([
      { state: { status: "pending" } },
    ]);
    stop();
    queryClient.unmount();
    queryClient.clear();

    const reopened = createCapshugQueryClient(updated);
    const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
    await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
    stopReopened();
    reopened.clear();
    expect((await updated.day(today)).done).toMatchObject([
      { id: morning!.id, status: "taken", takenAt },
    ]);
  } finally {
    await server.dispose();
  }
});

test("PLT-16: an old build asked to update can still stop reminders here, sign out and delete the account on the server", async () => {
  const server = await createTestApp({ appVersion: { version: "6.1.0", minimum: "6.1.0" } });
  try {
    const session = memorySessionStore();
    const build = (version: string) => {
      const gate = appVersionGate(version, {
        open: [...accountRecoveryPaths, ...openToOldVersions],
        send: server.fetch,
      });
      const client = createCapshugClient("http://capshug.test", {
        fetch: gate.fetch,
        session,
        language: "en",
        newId: () => crypto.randomUUID(),
        timeZone: () => "America/Sao_Paulo",
      });
      return { gate, client };
    };
    const updated = build("6.1.0").client;
    const old = build("6.0.0");
    await updated.signUp({ email: "ana@example.com", password: "correct horse battery" });
    const device = await updated.registerDevice({
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[phone-1]",
      platform: "ios",
      language: "en",
      criticalAlertsEnabled: false,
    });
    void old.client.listMedicines().catch(() => undefined);
    await vi.waitFor(() => expect(old.gate.updateRequired()).toBe(true));
    await old.client.removeDevice(device.id);
    await old.client.signOut();
    expect(await server.rowsIn("session")).toBe(0);

    await updated.signIn({ email: "ana@example.com", password: "correct horse battery" });
    expect(await updated.listDevices()).toEqual([]);
    await old.client.deleteAccount();
    expect(await server.rowsIn("user")).toBe(0);
  } finally {
    await server.dispose();
  }
});
