import { memorySessionStore } from "@quintal/auth/client";
import { twoFactorCookieHeader } from "@quintal/auth/contracts";
import { phoneOrigins } from "@tastik/contracts";
import { authenticatorCode, type AccountMailbox } from "@quintal/auth/testing";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTastikClient } from "../../lists/adapters/http.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";
import { testTastikAccount } from "./testing.ts";

const url = "http://tastik.test";
const ada = { email: "ada@example.com", password: "correct horse battery" };
const [phoneOrigin] = phoneOrigins;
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
    appOrigin: phoneOrigin,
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

function browserFetch(): typeof fetch {
  const jar = new Map<string, string>();
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("origin", url);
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
}

test("the web signs in with a same-origin cookie instead of a stored token", async () => {
  await server.reset();
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: browserFetch(),
  });
  await client.signUp(ada);
  expect(await client.session()).toMatchObject({ account: { email: ada.email } });
  expect(await client.listLists()).toEqual([]);
});

test("only mobile and desktop get the pending two-step cookie in a header scripts can read", async () => {
  await server.reset();
  const owner = device();
  await owner.signUp(ada);
  const setup = await owner.setUpTwoFactor({ password: ada.password });
  await owner.confirmTwoFactor({ code: await authenticatorCode(setup.authenticatorLink) });
  const signInHeaders: (string | null)[] = [];
  const watching =
    (send: typeof fetch): typeof fetch =>
    async (input, init) => {
      const response = await send(input, init);
      const address = input instanceof Request ? input.url : input.toString();
      if (address.endsWith("/api/auth/sign-in/email")) {
        signInHeaders.push(response.headers.get(twoFactorCookieHeader));
      }
      return response;
    };

  const web = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: watching(browserFetch()),
  });
  expect(await web.signIn(ada)).toEqual({ twoFactorRequired: true });
  const code = await authenticatorCode(setup.authenticatorLink);
  expect((await web.verifyTwoFactor({ code })).account.email).toBe(ada.email);

  const app = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: watching(server.fetch),
    session: memorySessionStore(),
    appOrigin: phoneOrigin,
  });
  expect(await app.signIn(ada)).toEqual({ twoFactorRequired: true });
  expect((await app.verifyTwoFactor({ code })).account.email).toBe(ada.email);

  expect(signInHeaders).toEqual([null, expect.stringMatching(/better-auth\.two_factor=/)]);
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

test("the server refuses a blank or overlong name from a client that skips the check", async () => {
  await server.reset();
  const session = memorySessionStore();
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session,
    appOrigin: phoneOrigin,
  });
  await client.signUp(ada);
  const changeName = async (name: string) =>
    server.fetch(`${url}/api/auth/update-user`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${await session.get()}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ name }),
    });
  for (const name of ["   ", "a".repeat(61)]) {
    const response = await changeName(name);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_NAME" });
  }
  expect((await changeName("  Ada  Lovelace ")).status).toBe(200);
  expect((await client.session())?.account.name).toBe("Ada Lovelace");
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
