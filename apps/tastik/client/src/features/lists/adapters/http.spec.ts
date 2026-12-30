import { aiAllowed } from "@quintal/ai/client/testing";
import { memorySessionStore } from "@quintal/auth/client";
import { expect, test } from "vitest";
import { aListOf, password, tastikServer, url } from "../../../server-testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";

const server = tastikServer({});

test("an invitation emails the invitee once, in the inviter's language, with the list and the owner's name", async () => {
  const ana = await server.person("ana@example.com", "Ana");
  const list = await ana.createList({ id: ana.newId(), name: "Feira", kind: "simple" });
  const portuguese = server.device({ language: "pt-BR" });
  await portuguese.signIn({ email: "ana@example.com", password });
  await portuguese.invite(list.id, { email: "bea@example.com" });
  await portuguese.invite(list.id, { email: "bea@example.com" });
  await ana.invite(list.id, { email: "cora@example.com" });
  expect(server.app.emailsTo("bea@example.com")).toEqual([
    {
      to: "bea@example.com",
      subject: 'Ana compartilhou "Feira" com você no Tastik',
      html: expect.stringContaining(`<a href="${url}/app/?invited=1"`),
      text: expect.stringContaining(`${url}/app/?invited=1`),
    },
  ]);
  expect(server.app.emailsTo("cora@example.com")).toEqual([
    expect.objectContaining({ subject: 'Ana shared "Feira" with you on Tastik' }),
  ]);
});

test("each account sees only its own lists", async () => {
  const { client: ada } = await server.signUp("ada@example.com");
  const { client: grace } = await server.signUp("grace@example.com");
  const list = await ada.createList({ id: ada.newId(), name: "Packing", kind: "simple" });
  expect(await grace.listLists()).toEqual([]);
  const passport = { id: grace.newId(), name: "Passport" };
  await rejectsWith(grace.getList(list.id), 404, "list_not_found");
  await rejectsWith(grace.createItem(list.id, passport), 404, "list_not_found");
  await rejectsWith(grace.deleteList(list.id), 404, "list_not_found");
  expect(await ada.listLists()).toEqual([list]);
  await ada.createItem(list.id, { id: ada.newId(), name: "Packing cubes" });
  await ada.createTag(list.id, { id: ada.newId(), name: "Packed" });
  expect((await ada.search("pack")).results).toHaveLength(3);
  expect(await grace.search("pack")).toEqual({ results: [], more: false });
});

test("refuses every list call without an account", async () => {
  await rejectsWith(server.device().listLists(), 401, "not_signed_in");
});

test("refuses changes past the per-minute limit but still reads", async () => {
  const { client } = await server.signUp("busy@example.com");
  server.app.blocked.changes = true;
  await rejectsWith(aListOf(client, "simple"), 429, "too_many_changes");
  expect(await client.listLists()).toEqual([]);
});

test("a client holding its own session never sends the server's cookie", async () => {
  const sent: (RequestCredentials | undefined)[] = [];
  const { client } = await server.signUp("ada@example.com", {
    fetch: (input, init) => {
      sent.push(init?.credentials);
      return server.app.fetch(input, init);
    },
  });
  await client.signOut();
  await client.signIn({ email: "ada@example.com", password });
  await client.listLists();
  await client.signOut();
  expect(sent.length).toBeGreaterThanOrEqual(4);
  expect(new Set(sent)).toEqual(new Set(["omit"]));
});

test("unversioned AI routes never reach the model, so a client from before the current consent can't send to it", async () => {
  const session = memorySessionStore();
  const client = (await server.signUp("ada@example.com", { session })).client;
  const list = await client.createList({ id: client.newId(), name: "Groceries", kind: "simple" });
  const headers = {
    authorization: `Bearer ${await session.get()}`,
    "content-type": "application/json",
  };
  const note = { note: "milk" };
  const description = { id: client.newId(), description: "Weekend packing list" };
  const post = async (path: string, body: unknown) =>
    (
      await server.app.fetch(`${url}/api/lists/${path}`, {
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
  expect(server.app.ai.requests).toHaveLength(0);
});

test("Organize sends only the names that need it, without links or notes", async () => {
  const { client } = await server.signUp("ada@example.com");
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
  server.app.ai.answer({ items: [] });
  await client.organizeItems(list.id, { scope: "list", itemIds }, aiAllowed);
  expect(server.app.ai.requests.map((request) => request.prompt)).toEqual([
    'List: "House"\nTags: ["Calls"]\nItems:\n1. "Call Maria about the vet"\n2. [tagged] "Paint the fence blue"',
  ]);
});

test("the list chat sends the message, the list so far and the last reply, and tells no list's room", async () => {
  const { client } = await server.signUp("ada@example.com");
  const list = {
    name: "Beach weekend",
    kind: "simple" as const,
    icon: "luggage" as const,
    items: [{ name: "Towels", kind: null, count: null, amount: null, stage: null }],
  };
  server.app.ai.answer(
    { list, reply: "Here it is. How many days?", suggestions: ["Two days"] },
    { list, reply: "Done.", suggestions: [] },
  );
  const first = await client.chatList({ message: "Packing for a beach weekend" }, aiAllowed);
  await client.chatList(
    {
      message: "Two days",
      soFar: first.list ?? undefined,
      replied: first.reply,
    },
    aiAllowed,
  );
  expect(server.app.ai.requests.map((request) => request.prompt)).toEqual([
    "List so far: none\nYour last reply: none\nMessage:\nPacking for a beach weekend",
    `List so far: ${JSON.stringify(list)}\nYour last reply: "Here it is. How many days?"\nMessage:\nTwo days`,
  ]);
  expect(await client.listLists()).toEqual([]);
  expect(server.app.roomEvents).toEqual([]);
});

test("deleting an account deletes its starter list's record", async () => {
  const { client } = await server.signUp("ada@example.com");
  await client.createStarterList({
    id: client.newId(),
    name: "Groceries",
    kind: "stepper",
    items: [{ name: "Milk", count: 2 }],
  });
  expect(await server.app.rowsIn("starter_lists")).toBe(1);
  await client.deleteAccount();
  expect(await server.app.rowsIn("starter_lists")).toBe(0);
});
