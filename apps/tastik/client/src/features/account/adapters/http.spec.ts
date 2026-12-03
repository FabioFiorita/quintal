import { authenticatorCode, createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { memorySessionStore } from "../../../session-store.ts";
import { createTastikClient } from "../../lists/adapters/http.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";
import { testTastikAccount, type AccountMailbox } from "./testing.ts";

const url = "http://tastik.test";
const ada = { email: "ada@example.com", password: "correct horse battery" };
let server: Awaited<ReturnType<typeof createTestApp>>;
let mailbox: AccountMailbox | undefined;

beforeAll(async () => {
  server = await createTestApp({
    onAccountEmail: ({ kind, email, link }) => mailbox?.deliver({ kind, email, link }),
  });
});

afterAll(async () => server?.dispose());

const device = () =>
  createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session: memorySessionStore(),
  });

testTastikAccount("HTTP account with local D1", async (next) => {
  mailbox = next;
  await server.reset();
  return {
    client: device(),
    freshDevice: device,
    authenticatorCode,
    openLink: async (link) => {
      const response = await server.fetch(link);
      expect(response.status).toBeLessThan(400);
    },
  };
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
  await client.signUp(ada);
  expect(await client.session()).toMatchObject({ account: { email: ada.email } });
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
  await client.signUp(ada);
  expect(await session.get()).toEqual(expect.any(String));
  await client.signOut();
  expect(await session.get()).toBeNull();
});

test("slows down repeated sign-in attempts", async () => {
  await server.reset();
  server.blocked.authAttempts = true;
  await rejectsWith(device().signIn(ada), 429, "too_many_requests");
  await rejectsWith(device().requestPasswordReset({ email: ada.email }), 429, "too_many_requests");
});

test("the reset link opens the web app's reset screen with its token", async () => {
  await server.reset();
  const client = device();
  await client.signUp(ada);
  await client.requestPasswordReset({ email: ada.email });
  const link = server.lastEmail(ada.email, "reset_password")?.link ?? "";
  const response = await server.fetch(link, { redirect: "manual" });
  const target = new URL(response.headers.get("location") ?? "", url);
  expect(target.pathname).toBe("/app/reset-password");
  expect(target.searchParams.get("token")).toBe(new URL(link).pathname.split("/").at(-1));
});

test("deleting an account removes its lists, items, preferences, sessions and subscription from the server", async () => {
  await server.reset();
  const client = device();
  await client.signUp(ada);
  const list = await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
  await client.createItem(list.id, { id: client.newId(), name: "Passport" });
  await client.updateListPreferences(list.id, { showCompleted: false });
  await client.updatePreferences({ lastListId: list.id });
  await client.subscription();
  await client.deleteAccount();
  for (const table of [
    "lists",
    "items",
    "list_preferences",
    "account_preferences",
    "session",
    "user",
    "subscriptions",
  ] as const) {
    expect(await server.rowsIn(table), table).toBe(0);
  }
});
