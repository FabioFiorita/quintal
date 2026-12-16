import { createTestApp } from "@capshug/server/testing";
import { memorySessionStore } from "@quintal/auth/client";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createCapshugClient } from "../../medicines/adapters/http.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import { legacySeed, testLegacyImport } from "./testing.ts";

const url = "http://capshug.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: CapshugClientSources;

beforeAll(async () => {
  server = await createTestApp({ now: () => sources.now() });
});

beforeEach(async () => {
  sources = {
    now: () => "2026-12-04T22:00:00.000Z",
    newId: () => crypto.randomUUID(),
    timeZone: () => "America/Sao_Paulo",
  };
  await server.reset();
  server.store.subscribeEveryone = false;
});

afterAll(async () => server?.dispose());

function device() {
  const statuses: number[] = [];
  const client = createCapshugClient(url, {
    language: "en",
    newId: () => sources.newId(),
    timeZone: () => sources.timeZone(),
    session: memorySessionStore(),
    fetch: async (input, init) => {
      const response = await server.fetch(input, init);
      const path = new URL(String(input instanceof Request ? input.url : input)).pathname;
      if (path === "/api/imports/legacy") statuses.push(response.status);
      return response;
    },
  });
  return { client, statuses };
}

async function signedIn(email = "ana@example.com") {
  const { client, statuses } = device();
  const session = await client.signUp({ email, password: "correct horse battery" });
  return { client, accountId: session.account.id, statuses };
}

testLegacyImport("HTTP legacy import with local D1", async (nextSources) => {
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
  await client.importLegacyData(legacySeed);
  await client.importLegacyData(legacySeed);
  expect(statuses).toEqual([201, 200]);
  expect(server.store.checks).toBe(0);
  expect(await server.rowsIn("medicines")).toBe(2);
  expect(await server.rowsIn("legacy_imports")).toBe(1);
});

test("a second device can track a previously imported medicine after sign-in", async () => {
  const { client } = await signedIn();
  await client.importLegacyData(legacySeed);
  await client.signOut();

  const { client: tablet } = device();
  await tablet.signIn({ email: "ana@example.com", password: "correct horse battery" });
  expect(await tablet.legacyImportReceipt()).toMatchObject({ medicinesCount: 2 });
  const [losartana] = await tablet.listMedicines();
  expect(await tablet.pauseMedicine(losartana!.id, { until: null })).toMatchObject({
    status: "paused",
  });
});

test("deleting the account deletes its import, so a new account can import again", async () => {
  const { client } = await signedIn();
  await client.importLegacyData(legacySeed);
  await client.deleteAccount();
  expect(await server.rowsIn("legacy_imports")).toBe(0);
  expect(await server.rowsIn("medicines")).toBe(0);

  const again = await signedIn("bia@example.com");
  expect(await again.client.legacyImportReceipt()).toBeNull();
  expect(await again.client.importLegacyData(legacySeed)).toMatchObject({ alreadyImported: false });
});
