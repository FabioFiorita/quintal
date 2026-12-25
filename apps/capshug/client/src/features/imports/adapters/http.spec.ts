import { createTestApp } from "@capshug/server/testing";
import { memorySessionStore } from "@quintal/auth/client";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { createCapshugClient } from "../../medicines/adapters/http.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import { testLegacyImport } from "./testing.ts";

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
