import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTastikClient } from "../../lists/adapters/http.ts";
import type { TastikClientSources } from "../../lists/adapters/client-testing.ts";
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
