import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { createTastikClient } from "./http.ts";
import type { TastikClientSources } from "./local.ts";
import { testTastikSharing } from "./sharing-testing.ts";
import { testAttachments } from "./attachments-testing.ts";
import { testTastikClient } from "./testing.ts";
import { testSmartLists, type SmartListsSetup } from "./ai-testing.ts";
import { testOrganize } from "./organize-testing.ts";
import { testStarterList } from "./starter-list-testing.ts";
import type { TastikClient } from "../../../client.ts";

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

async function signedIn(email: string, session = memorySessionStore()) {
  const client = createTastikClient(url, {
    fetch: server.fetch,
    session,
    newId: () => sources.newId(),
    openLiveSocket: server.openLiveSocket,
  });
  await client.signUp({ email, password: "correct horse battery" });
  return client;
}

testTastikClient("HTTP client with local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return signedIn("owner@example.com");
});

async function verify(email: string) {
  const response = await server.fetch(server.lastEmail(email, "verify_email")?.link ?? "");
  expect(response.status).toBeLessThan(400);
}

const people = {
  async person(email: string, name: string) {
    const client = await signedIn(email);
    await verify(email);
    await client.changeName({ name });
    return client;
  },
  async lapse(person: TastikClient, stillSubscribed: TastikClient[]) {
    server.store.subscribeEveryone = false;
    for (const client of stillSubscribed) {
      const session = await client.session();
      server.store.subscribe(session!.account.id);
    }
    await person.subscription();
  },
};

testStarterList("HTTP starter list through local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return {
    device: () => signedIn("ana@example.com"),
    async anotherDevice() {
      const client = createTastikClient(url, {
        fetch: server.fetch,
        session: memorySessionStore(),
        newId: () => sources.newId(),
        openLiveSocket: server.openLiveSocket,
      });
      await client.signIn({ email: "ana@example.com", password: "correct horse battery" });
      return client;
    },
    async lapse(client) {
      server.store.subscribeEveryone = false;
      await client.subscription();
    },
  };
});

testTastikSharing("HTTP clients sharing through local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return {
    ...people,
    async unverified(email) {
      return { client: await signedIn(email), verify: () => verify(email) };
    },
  };
});

async function smartLists(nextSources: TastikClientSources): Promise<SmartListsSetup> {
  sources = nextSources;
  await server.reset();
  return {
    ...people,
    model: {
      answer: (...outputs) => server.ai.answer(...outputs),
      breakDown: () => {
        server.ai.unreachable = true;
      },
      repair: () => {
        server.ai.unreachable = false;
      },
    },
  };
}

testSmartLists("Smart Add and the list chat through local D1 and the local model", smartLists);
testOrganize("Organize through local D1 and the local model", smartLists);

test("an invitation cancelled during the owner subscription check cannot grant access", async ({
  onTestFinished,
}) => {
  let now = "2026-01-01T00:00:00.000Z";
  sources = { now: () => now, newId: () => crypto.randomUUID() };
  await server.reset();
  const ana = await people.person("ana@example.com", "Ana");
  const bea = await people.person("bea@example.com", "Bea");
  server.store.subscribe((await ana.session())!.account.id, "2026-01-02T00:00:00.000Z");
  const list = await ana.createList({ id: ana.newId(), name: "Camping", kind: "simple" });
  const invitation = await ana.invite(list.id, { email: "bea@example.com" });
  now = "2026-01-03T00:00:00.000Z";
  const check = vi.spyOn(server.store.revenueCat, "entitlement");
  onTestFinished(() => check.mockRestore());
  check.mockImplementationOnce(async () => {
    await ana.cancelInvitation(list.id, invitation.id);
    return { active: true, expiresAt: null };
  });
  await expect(bea.acceptInvitation(invitation.id)).rejects.toMatchObject({ status: 404 });
  await expect(bea.getList(list.id)).rejects.toMatchObject({ status: 404 });
});

test("an invitation emails the invitee once, in the inviter's language, with the list and the owner's name", async () => {
  sources = { now: () => "2026-01-01T00:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const ana = await signedIn("ana@example.com");
  await server.fetch(server.lastEmail("ana@example.com", "verify_email")?.link ?? "");
  await ana.changeName({ name: "Ana" });
  const list = await ana.createList({ id: ana.newId(), name: "Feira", kind: "simple" });
  const portuguese = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    session: memorySessionStore(),
    fetch: server.fetch,
    language: "pt-BR",
  });
  await portuguese.signIn({ email: "ana@example.com", password: "correct horse battery" });
  await portuguese.invite(list.id, { email: "bea@example.com" });
  await portuguese.invite(list.id, { email: "bea@example.com" });
  await ana.invite(list.id, { email: "cora@example.com" });
  expect(server.invitationsTo("bea@example.com")).toEqual([
    {
      to: "bea@example.com",
      locale: "pt-BR",
      subject: 'Ana compartilhou "Feira" com você no Tastik',
      html: expect.stringContaining(`<a href="${url}/app/?invited=1"`),
      text: expect.stringContaining(`${url}/app/?invited=1`),
    },
  ]);
  expect(server.invitationsTo("cora@example.com")).toEqual([
    expect.objectContaining({ locale: "en", subject: 'Ana shared "Feira" with you on Tastik' }),
  ]);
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

test("unversioned AI routes never reach the model, so a client from before the current consent can't send to it", async () => {
  sources = { now: () => "2026-01-15T10:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const session = memorySessionStore();
  const client = await signedIn("ada@example.com", session);
  const list = await client.createList({ id: client.newId(), name: "Groceries", kind: "simple" });
  const headers = {
    authorization: `Bearer ${await session.get()}`,
    "content-type": "application/json",
  };
  const note = { note: "milk" };
  const description = { id: client.newId(), description: "Weekend packing list" };
  const post = async (path: string, body: unknown) =>
    (
      await server.fetch(`${url}/api/lists/${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      })
    ).status;
  expect({
    smartAdd: await post(`${list.id}/items/smart-add`, note),
    describe: await post("describe", description),
    preview: await post(`${list.id}/items/preview`, note),
  }).toEqual({ smartAdd: 404, describe: 404, preview: 404 });
  expect(server.ai.requests).toHaveLength(0);
});

test("Smart Add asks the model with the list's name, kind and tags, and tells the list's room", async () => {
  sources = { now: () => "2026-01-15T10:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const client = await signedIn("ada@example.com");
  const list = await client.createList({
    id: client.newId(),
    name: "Trip costs",
    kind: "calculator",
  });
  server.roomEvents.length = 0;
  server.ai.answer({
    items: [
      {
        name: "Coffee",
        kind: null,
        count: null,
        amount: 8.9,
        stage: null,
        notes: null,
        url: null,
        tag: null,
      },
    ],
  });
  await client.createTag(list.id, { id: client.newId(), name: "Food" });
  server.roomEvents.length = 0;
  await client.smartAddItems(list.id, { note: "coffee 8.90" });
  expect(server.ai.requests).toEqual([
    expect.objectContaining({
      prompt: 'List: "Trip costs", kind: calculator\nTags: ["Food"]\nNote:\ncoffee 8.90',
    }),
  ]);
  expect(server.roomEvents).toEqual([{ changed: list.id }]);
});

test("Organize sends only the names that need it, without links or notes", async () => {
  sources = { now: () => "2026-01-15T10:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const client = await signedIn("ada@example.com");
  const list = await client.createList({ id: client.newId(), name: "House", kind: "simple" });
  const tag = await client.createTag(list.id, { id: client.newId(), name: "Calls" });
  const itemIds = [];
  for (const [name, tagId] of [
    ["Bread", tag.id],
    ["Call Maria about the vet https://vet.example.com", null],
    ["Paint the fence blue", tag.id],
  ] as const) {
    const item = { id: client.newId(), name, notes: "Private", tagId };
    itemIds.push((await client.createItem(list.id, item)).id);
  }
  server.ai.answer({ items: [] });
  await client.organizeItems(list.id, { scope: "list", itemIds });
  expect(server.ai.requests.map((request) => request.prompt)).toEqual([
    'List: "House"\nTags: ["Calls"]\nItems:\n1. "Call Maria about the vet"\n2. [tagged] "Paint the fence blue"',
  ]);
});

test("the list chat sends the message, the list so far and the last reply, and tells no list's room", async () => {
  sources = { now: () => "2026-01-15T10:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const client = await signedIn("ada@example.com");
  const list = {
    name: "Beach weekend",
    kind: "simple" as const,
    icon: "luggage" as const,
    items: [{ name: "Towels", kind: null, count: null, amount: null, stage: null }],
  };
  server.ai.answer(
    { list, reply: "Here it is. How many days?", suggestions: ["Two days"] },
    { list, reply: "Done.", suggestions: [] },
  );
  const first = await client.chatList({ message: "Packing for a beach weekend" });
  await client.chatList({
    message: "Two days",
    soFar: first.list ?? undefined,
    replied: first.reply,
  });
  expect(server.ai.requests.map((request) => request.prompt)).toEqual([
    "List so far: none\nYour last reply: none\nMessage:\nPacking for a beach weekend",
    `List so far: ${JSON.stringify(list)}\nYour last reply: "Here it is. How many days?"\nMessage:\nTwo days`,
  ]);
  expect(await client.listLists()).toEqual([]);
  expect(server.roomEvents).toEqual([]);
});

test("deleting an account deletes its AI usage", async () => {
  sources = { now: () => "2026-01-15T10:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const client = await signedIn("ada@example.com");
  const list = await client.createList({ id: client.newId(), name: "Groceries", kind: "simple" });
  server.ai.answer({
    items: [{ name: "Milk", kind: null, count: null, amount: null, stage: null }],
  });
  await client.smartAddItems(list.id, { note: "milk" });
  expect(await server.rowsIn("ai_usage")).toBe(1);
  await client.deleteAccount();
  expect(await server.rowsIn("ai_usage")).toBe(0);
});

test("deleting an account deletes its starter list's record", async () => {
  sources = { now: () => "2026-01-15T10:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const client = await signedIn("ada@example.com");
  await client.createStarterList({
    id: client.newId(),
    name: "Groceries",
    kind: "stepper",
    items: [{ name: "Milk", count: 2 }],
  });
  expect(await server.rowsIn("starter_lists")).toBe(1);
  await client.deleteAccount();
  expect(await server.rowsIn("starter_lists")).toBe(0);
});
