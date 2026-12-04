import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { createTastikClient } from "./http.ts";
import type { TastikClientSources } from "./local.ts";
import { testAttachments } from "./attachments-testing.ts";
import { testTastikClient } from "./testing.ts";

const url = "http://tastik.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: TastikClientSources;

beforeAll(async () => {
  server = await createTestApp({
    now: () => sources.now(),
    limits: () => sources.limits,
  });
  server.app.get("/broken/api/lists", (context) => context.json([{ name: "Packing" }]));
});

afterAll(async () => server?.dispose());

async function signedIn(email: string) {
  const client = createTastikClient(url, {
    fetch: server.fetch,
    session: memorySessionStore(),
    newId: () => sources.newId(),
  });
  await client.signUp({ email, password: "correct horse battery" });
  return client;
}

testTastikClient("HTTP client with local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return signedIn("owner@example.com");
});

testAttachments("HTTP attachments with local D1 and R2", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return signedIn("owner@example.com");
});

test("each account sees only its own lists", async () => {
  sources = { now: () => "2026-01-01T00:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const ada = await signedIn("ada@example.com");
  const grace = await signedIn("grace@example.com");
  const list = await ada.createList({ id: ada.newId(), name: "Packing", kind: "simple" });
  expect(await grace.listLists()).toEqual([]);
  await expect(grace.getList(list.id)).rejects.toMatchObject({ status: 404 });
  await expect(
    grace.createItem(list.id, { id: grace.newId(), name: "Passport" }),
  ).rejects.toMatchObject({
    status: 404,
  });
  await expect(grace.deleteList(list.id)).rejects.toMatchObject({ status: 404 });
  expect(await ada.listLists()).toEqual([list]);
  await ada.createItem(list.id, { id: ada.newId(), name: "Packing cubes" });
  await ada.createTag(list.id, { id: ada.newId(), name: "Packed" });
  expect((await ada.search("pack")).results).toHaveLength(3);
  expect(await grace.search("pack")).toEqual({ results: [], more: false });
});

test("refuses every list call without an account", async () => {
  const signedOut = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
  });
  const result = signedOut.listLists();
  await expect(result).rejects.toBeInstanceOf(TastikApiError);
  await expect(result).rejects.toMatchObject({ status: 401, body: { error: "not_signed_in" } });
});

test("refuses changes past the per-minute limit but still reads", async () => {
  sources = { now: () => "2026-01-01T00:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const client = await signedIn("busy@example.com");
  server.blocked.changes = true;
  await expect(
    client.createList({ id: client.newId(), name: "Packing", kind: "simple" }),
  ).rejects.toMatchObject({
    status: 429,
    body: { error: "too_many_changes" },
  });
  expect(await client.listLists()).toEqual([]);
});

test("detects invalid response bodies at the HTTP boundary", async () => {
  const brokenClient = createTastikClient(`${url}/api/broken`, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
  });
  const result = brokenClient.listLists();
  await expect(result).rejects.toBeInstanceOf(TastikContractError);
  await expect(result).rejects.toMatchObject({ status: 200 });
});

test("a client holding its own session never sends the server's cookie", async () => {
  sources = { now: () => "2026-01-01T00:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const sent: (RequestCredentials | undefined)[] = [];
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    session: memorySessionStore(),
    fetch: (input, init) => {
      sent.push(init?.credentials);
      return server.fetch(input, init);
    },
  });
  await client.signUp({ email: "ada@example.com", password: "correct horse battery" });
  await client.signOut();
  await client.signIn({ email: "ada@example.com", password: "correct horse battery" });
  await client.listLists();
  await client.signOut();
  expect(sent.length).toBeGreaterThanOrEqual(4);
  expect(new Set(sent)).toEqual(new Set(["omit"]));
});
