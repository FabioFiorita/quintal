import { apiErrorSchema, phoneOrigins, timeZoneHeader } from "@capshug/contracts";
import { accountFetch, memorySessionStore, type SessionStore } from "@quintal/auth/client";
import { authenticatorCode, type AccountMailbox } from "@quintal/auth/testing";
import { createTestApp } from "@capshug/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError } from "../../../errors.ts";
import { createCapshugClient } from "../../medicines/adapters/http.ts";
import { rejectsWith, testCapshugAccount } from "./testing.ts";

const url = "http://capshug.test";
const ana = { email: "ana@example.com", password: "correct horse battery" };
const [phoneOrigin] = phoneOrigins;
let server: Awaited<ReturnType<typeof createTestApp>>;
let mailbox: AccountMailbox | undefined;
const sessions = new WeakMap<CapshugClient, SessionStore>();

beforeAll(async () => {
  server = await createTestApp({
    onAccountEmail: ({ kind, email, link }) => mailbox?.deliver({ kind, email, link }),
  });
});

afterAll(async () => server?.dispose());

function device() {
  const session = memorySessionStore();
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session,
    appOrigin: phoneOrigin,
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => "UTC",
  });
  sessions.set(client, session);
  return client;
}

async function readMedicines(client: CapshugClient) {
  const request = accountFetch({ fetch: server.fetch, session: sessions.get(client) });
  const response = await request(`${url}/api/medicines`, { headers: { [timeZoneHeader]: "UTC" } });
  if (!response.ok) {
    throw new CapshugApiError(response.status, apiErrorSchema.parse(await response.json()));
  }
}

testCapshugAccount("HTTP account with local D1", async (next) => {
  mailbox = next;
  await server.reset();
  return {
    client: device(),
    freshDevice: device,
    authenticatorCode,
    signedInOnly: readMedicines,
    openLink: async (link) => {
      const response = await server.fetch(link);
      expect(response.status).toBeLessThan(400);
    },
  };
});

test("the phone keeps its session token and forgets it on sign-out", async () => {
  await server.reset();
  const session = memorySessionStore();
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session,
    appOrigin: phoneOrigin,
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => "UTC",
  });
  await client.signUp(ana);
  expect(await session.get()).toEqual(expect.any(String));
  await client.signOut();
  expect(await session.get()).toBeNull();
});

test("a phone in Brazilian Portuguese gets its confirmation email in Portuguese", async () => {
  await server.reset();
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session: memorySessionStore(),
    appOrigin: phoneOrigin,
    language: "pt-BR",
    newId: () => crypto.randomUUID(),
    timeZone: () => "UTC",
  });
  await client.signUp(ana);
  expect(server.lastEmail(ana.email, "verify_email")?.locale).toBe("pt-BR");
});

test("slows down repeated sign-in attempts", async () => {
  await server.reset();
  server.blocked.authAttempts = true;
  await rejectsWith(device().signIn(ana), 429, "too_many_requests");
  await rejectsWith(device().requestPasswordReset({ email: ana.email }), 429, "too_many_requests");
});
