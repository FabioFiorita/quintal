import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { memorySessionStore } from "../../../session-store.ts";
import { createTastikClient } from "../../lists/adapters/http.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";
import { testTastikAccount, type AccountSources } from "./testing.ts";

const url = "http://tastik.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: AccountSources | undefined;

beforeAll(async () => {
  server = await createTestApp({
    onSignInCode: ({ email, code }) => sources?.deliverCode(email, code),
  });
});

afterAll(async () => server?.dispose());

testTastikAccount("HTTP account with local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session: memorySessionStore(),
  });
});

test("the web signs in with a same-origin cookie instead of a stored token", async () => {
  await server.reset();
  const jar = new Map<string, string>();
  const browser: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    if (jar.size > 0)
      headers.set("cookie", [...jar].map(([name, value]) => `${name}=${value}`).join("; "));
    const response = await server.fetch(input, { ...init, headers });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ""] = cookie.split(";");
      const [name = "", value = ""] = pair.split("=");
      jar.set(name, value);
    }
    return response;
  };
  const client = createTastikClient(url, { newId: () => crypto.randomUUID(), fetch: browser });
  await client.sendSignInCode({ email: "web@example.com" });
  await client.signIn({
    email: "web@example.com",
    code: server.lastCode("web@example.com")?.code ?? "",
  });
  expect(await client.session()).toMatchObject({ account: { email: "web@example.com" } });
  expect(await client.listLists()).toEqual([]);
});

test("stores the token for mobile and desktop and forgets it on sign-out", async () => {
  await server.reset();
  const session = memorySessionStore();
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session,
  });
  await client.sendSignInCode({ email: "phone@example.com" });
  await client.signIn({
    email: "phone@example.com",
    code: server.lastCode("phone@example.com")?.code ?? "",
  });
  expect(await session.get()).toEqual(expect.any(String));
  await client.signOut();
  expect(await session.get()).toBeNull();
});

test("slows down repeated code requests", async () => {
  await server.reset();
  server.blocked.signInCodes = true;
  const client = createTastikClient(url, { newId: () => crypto.randomUUID(), fetch: server.fetch });
  await rejectsWith(client.sendSignInCode({ email: "ada@example.com" }), 429, "too_many_requests");
});

test("deleting an account removes its lists, items, sessions and subscription from the server", async () => {
  await server.reset();
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session: memorySessionStore(),
  });
  await client.sendSignInCode({ email: "gone@example.com" });
  await client.signIn({
    email: "gone@example.com",
    code: server.lastCode("gone@example.com")?.code ?? "",
  });
  const list = await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
  await client.createItem(list.id, { id: client.newId(), name: "Passport" });
  await client.subscription();
  await client.deleteAccount();
  for (const table of ["lists", "items", "session", "user", "subscriptions"] as const) {
    expect(await server.rowsIn(table), table).toBe(0);
  }
});
