import { appOriginHeader, tokenSessionHeader } from "@quintal/auth/contracts";
import { liveTicketSchema, phoneOrigins } from "@tastik/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin, testSecret } from "../../../testing.ts";
import { openLiveSocket, type LiveRooms } from "./socket.ts";
import type { LiveAccess } from "./ticket.pure.ts";

const [phoneOrigin = ""] = phoneOrigins;
let server: Awaited<ReturnType<typeof createTestApp>>;
let clock = "2026-03-01T12:00:00.000Z";

beforeAll(async () => {
  server = await createTestApp({ now: () => clock });
});

afterAll(async () => server?.dispose());

beforeEach(async () => {
  clock = "2026-03-01T12:00:00.000Z";
  await server.reset();
});

async function person(email: string) {
  const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [tokenSessionHeader]: "true",
      [appOriginHeader]: phoneOrigin,
    },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(signUp.status).toBe(200);
  const verified = await server.fetch(server.lastEmail(email, "verify_email")?.link ?? "");
  expect(verified.status).toBeLessThan(400);
  const authorization = `Bearer ${signUp.headers.get("set-auth-token")}`;
  const call = (method: string, path: string, body?: unknown) =>
    server.fetch(`${testOrigin}/api${path}`, {
      method,
      headers: {
        authorization,
        [appOriginHeader]: phoneOrigin,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return {
    call,
    async json(method: string, path: string, body?: unknown) {
      const response = await call(method, path, body);
      expect(response.ok, `${method} ${path} answered ${response.status}`).toBe(true);
      return response.json() as Promise<{ id: string } & Record<string, unknown>>;
    },
  };
}

type Person = Awaited<ReturnType<typeof person>>;

async function sharedList() {
  const ana = await person("ana@example.com");
  const bea = await person("bea@example.com");
  const list = await ana.json("POST", "/lists", {
    id: crypto.randomUUID(),
    name: "Groceries",
    kind: "simple",
  });
  await ana.json("POST", `/lists/${list.id}/invitations`, { email: "bea@example.com" });
  const [invitation] = (await bea.json("GET", "/invitations")) as unknown as { id: string }[];
  await bea.json("POST", `/invitations/${invitation?.id}/accept`);
  return { ana, bea, listId: list.id, beaId: await accountId(bea, list.id) };
}

async function accountId(someone: Person, listId: string) {
  const detail = (await someone.json("GET", `/lists/${listId}`)) as unknown as {
    members: { id: string; email: string }[];
  };
  return detail.members.find((member) => member.email === "bea@example.com")?.id ?? "";
}

async function ticketFor(someone: Person, listId: string) {
  const response = await someone.call("GET", `/lists/${listId}/live`);
  return {
    response,
    body: response.ok ? liveTicketSchema.parse(await response.json()) : undefined,
  };
}

function connectingRooms() {
  const connected: LiveAccess[] = [];
  const rooms: LiveRooms = {
    changed: () => undefined,
    removed: () => undefined,
    async connect(access) {
      connected.push(access);
      return new Response("connected");
    },
  };
  return { rooms, connected };
}

async function open(ticket: string, headers: Record<string, string> = { upgrade: "websocket" }) {
  const live = connectingRooms();
  const response = await openLiveSocket(
    new Request(`${testOrigin}/api/live?ticket=${encodeURIComponent(ticket)}`, { headers }),
    { store: server.lists, liveSecret: testSecret, now: () => clock, rooms: live.rooms },
  );
  return { status: response.status, connected: live.connected };
}

test("the owner and an editor get a ticket that opens the list's live connection for a minute", async () => {
  const { ana, bea, listId, beaId } = await sharedList();
  const owners = await ticketFor(ana, listId);
  const editors = await ticketFor(bea, listId);
  expect(owners.response.headers.get("cache-control")).toBe("no-store");
  expect(owners.body?.expiresAt).toBe("2026-03-01T12:01:00.000Z");
  expect((await open(owners.body?.ticket ?? "")).connected).toEqual([
    { listId, accountId: expect.any(String) },
  ]);
  expect(await open(editors.body?.ticket ?? "")).toEqual({
    status: 200,
    connected: [{ listId, accountId: beaId }],
  });
});

test("someone without the list gets no ticket", async () => {
  const { listId } = await sharedList();
  const cora = await person("cora@example.com");
  const { response } = await ticketFor(cora, listId);
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "list_not_found" });
});

test("asking for tickets doesn't use up the account's changes", async () => {
  const { ana, listId } = await sharedList();
  server.blocked.changes = true;
  expect((await ticketFor(ana, listId)).response.status).toBe(200);
});

test("the connection refuses an expired, altered or missing ticket, and a plain request", async () => {
  const { ana, listId } = await sharedList();
  const ticket = (await ticketFor(ana, listId)).body?.ticket ?? "";
  const [payload = "", signature = ""] = ticket.split(".");
  const forged = `${btoa(JSON.stringify([listId, "someone-else", "2030-01-01T00:00:00.000Z"]))}.${signature}`;
  expect((await open(`${payload}.${signature.slice(0, -2)}AA`)).status).toBe(403);
  expect((await open(forged)).status).toBe(403);
  expect((await open("")).status).toBe(403);
  expect((await open(ticket, {})).status).toBe(426);
  clock = "2026-03-01T12:01:00.000Z";
  expect(await open(ticket)).toEqual({ status: 403, connected: [] });
});

test("a ticket stops working once its holder is removed from the list", async () => {
  const { ana, bea, listId, beaId } = await sharedList();
  const ticket = (await ticketFor(bea, listId)).body?.ticket ?? "";
  await ana.call("DELETE", `/lists/${listId}/collaborators/${beaId}`);
  expect(await open(ticket)).toEqual({ status: 403, connected: [] });
});

test("every change to a list tells its room, and reads and refused changes don't", async () => {
  const { ana, bea, listId } = await sharedList();
  server.roomEvents.length = 0;
  const item = await bea.json("POST", `/lists/${listId}/items`, {
    id: crypto.randomUUID(),
    name: "Eggs",
  });
  await ana.json("PATCH", `/lists/${listId}/items/${item.id}`, { done: true });
  await ana.json("PATCH", `/lists/${listId}`, { name: "Market" });
  await ana.json("GET", `/lists/${listId}`);
  await ticketFor(bea, listId);
  expect((await bea.call("PATCH", `/lists/${listId}`, { name: "Mine" })).status).toBe(403);
  expect((await bea.call("DELETE", `/lists/${listId}/items/${crypto.randomUUID()}`)).status).toBe(
    404,
  );
  expect(server.roomEvents).toEqual([
    { changed: listId },
    { changed: listId },
    { changed: listId },
  ]);
});

test("answering an invitation tells the list's room", async () => {
  const ana = await person("ana@example.com");
  const bea = await person("bea@example.com");
  const cora = await person("cora@example.com");
  const list = await ana.json("POST", "/lists", {
    id: crypto.randomUUID(),
    name: "Groceries",
    kind: "simple",
  });
  await ana.json("POST", `/lists/${list.id}/invitations`, { email: "bea@example.com" });
  await ana.json("POST", `/lists/${list.id}/invitations`, { email: "cora@example.com" });
  server.roomEvents.length = 0;
  const [forBea] = (await bea.json("GET", "/invitations")) as unknown as { id: string }[];
  const [forCora] = (await cora.json("GET", "/invitations")) as unknown as { id: string }[];
  await bea.json("POST", `/invitations/${forBea?.id}/accept`);
  expect((await cora.call("DELETE", `/invitations/${forCora?.id}`)).status).toBe(204);
  expect(server.roomEvents).toEqual([{ changed: list.id }, { changed: list.id }]);
});

test("removing an editor, leaving and stopping sharing close the editors' connections", async () => {
  const { ana, bea, listId, beaId } = await sharedList();
  server.roomEvents.length = 0;
  await ana.call("DELETE", `/lists/${listId}/collaborators/${beaId}`);
  expect(server.roomEvents).toEqual([
    { removed: listId, accountIds: [beaId] },
    { changed: listId },
  ]);

  await ana.json("POST", `/lists/${listId}/invitations`, { email: "bea@example.com" });
  const [again] = (await bea.json("GET", "/invitations")) as unknown as { id: string }[];
  await bea.json("POST", `/invitations/${again?.id}/accept`);
  server.roomEvents.length = 0;
  expect((await bea.call("POST", `/lists/${listId}/leave`)).status).toBe(204);
  expect(server.roomEvents).toEqual([
    { removed: listId, accountIds: [beaId] },
    { changed: listId },
  ]);

  await ana.json("POST", `/lists/${listId}/invitations`, { email: "bea@example.com" });
  const [third] = (await bea.json("GET", "/invitations")) as unknown as { id: string }[];
  await bea.json("POST", `/invitations/${third?.id}/accept`);
  server.roomEvents.length = 0;
  expect((await ana.call("DELETE", `/lists/${listId}/sharing`)).status).toBe(204);
  expect(server.roomEvents).toEqual([
    { removed: listId, accountIds: [beaId] },
    { changed: listId },
  ]);
});
