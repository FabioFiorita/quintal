import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@capshug/server/testing";
import { afterAll, beforeAll } from "vitest";
import { testCapshugDoses } from "../../doses/adapters/testing.ts";
import { testCapshugHistory } from "../../history/adapters/testing.ts";
import { testCapshugPeople } from "../../people/adapters/testing.ts";
import { testCapshugReminders } from "../../reminders/adapters/testing.ts";
import { createCapshugClient } from "./http.ts";
import type { CapshugClientSources } from "./local.ts";
import { testCapshugMedicines } from "./testing.ts";

const url = "http://capshug.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: CapshugClientSources;

beforeAll(async () => {
  server = await createTestApp({ now: () => sources.now() });
});

afterAll(async () => server?.dispose());

async function signedIn(email: string) {
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session: memorySessionStore(),
    language: "en",
    newId: () => sources.newId(),
    timeZone: () => sources.timeZone(),
  });
  await client.signUp({ email, password: "correct horse battery" });
  return client;
}

async function fresh(next: CapshugClientSources) {
  sources = next;
  await server.reset();
  return signedIn("owner@example.com");
}

testCapshugMedicines("HTTP client with local D1", fresh);
testCapshugPeople("HTTP client with local D1", fresh);
testCapshugDoses("HTTP client with local D1", fresh);
testCapshugHistory("HTTP client with local D1", fresh);
testCapshugReminders("HTTP client with local D1", fresh);
