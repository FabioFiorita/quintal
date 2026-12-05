import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTastikClient } from "../../lists/adapters/http.ts";
import type { TastikClientSources } from "../../lists/adapters/local.ts";
import { testV4Import, v4Seed } from "./testing.ts";

const url = "http://tastik.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: TastikClientSources;

beforeAll(async () => {
  server = await createTestApp({ now: () => sources.now(), limits: () => sources.limits });
});

beforeEach(async () => {
  sources = { now: () => "2026-01-01T00:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  server.store.subscribeEveryone = false;
});

afterAll(async () => server?.dispose());

async function signedIn(email = "owner@example.com") {
  const statuses: number[] = [];
  const client = createTastikClient(url, {
    newId: () => sources.newId(),
    session: memorySessionStore(),
    fetch: async (input, init) => {
      const response = await server.fetch(input, init);
      if (
        new URL(String(input instanceof Request ? input.url : input)).pathname === "/api/imports/v4"
      ) {
        statuses.push(response.status);
      }
      return response;
    },
  });
  const session = await client.signUp({ email, password: "correct horse battery" });
  return { client, accountId: session.account.id, statuses };
}

testV4Import("HTTP v4 import with local D1", async (nextSources) => {
  sources = nextSources;
  const { client, accountId } = await signedIn();
  return {
    client,
    subscribe: async () => {
      server.store.subscribe(accountId);
      await client.subscription();
    },
  };
});

test("the first import answers 201 and a retry 200, without asking about a subscription", async () => {
  const { client, statuses } = await signedIn();
  await client.importV4Data(v4Seed);
  await client.importV4Data(v4Seed);
  expect(statuses).toEqual([201, 200]);
  expect(server.store.checks).toBe(0);
  expect(await server.rowsIn("lists")).toBe(4);
  expect(await server.rowsIn("items")).toBe(11);
  expect(await server.rowsIn("v4_imports")).toBe(1);
});

test("a save that loses a race with another import adds nothing", async () => {
  const { client, accountId } = await signedIn();
  const first = await client.importV4Data(v4Seed);
  const late = {
    list: {
      id: crypto.randomUUID(),
      name: "Late",
      kind: "simple" as const,
      icon: "list" as const,
      color: "stone" as const,
      hideCheckboxes: false,
      showTotal: false,
      createdAt: first.importedAt,
      updatedAt: first.importedAt,
    },
    preferences: { showCompleted: true, itemSort: { by: "manual" as const, ascending: true } },
    tags: [],
    records: [],
  };
  const { alreadyImported: _alreadyImported, ...receipt } = first;
  expect(await server.imports.saveImport(accountId, receipt, [late])).toBe("already_imported");
  expect(await server.rowsIn("lists")).toBe(4);
  expect(await server.rowsIn("list_preferences")).toBe(4);
});

test("deleting the account deletes its import, so a new account can import again", async () => {
  const { client } = await signedIn();
  await client.importV4Data(v4Seed);
  await client.deleteAccount();
  expect(await server.rowsIn("v4_imports")).toBe(0);
  expect(await server.rowsIn("lists")).toBe(0);

  const again = await signedIn();
  expect(await again.client.v4ImportReceipt()).toBeNull();
  expect(await again.client.importV4Data(v4Seed)).toMatchObject({ alreadyImported: false });
});
