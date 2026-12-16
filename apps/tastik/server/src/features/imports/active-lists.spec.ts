import { appOriginHeader, tokenSessionHeader } from "@quintal/auth/contracts";
import { phoneOrigins } from "@tastik/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { sharingStore } from "../sharing/store.ts";

let server: Awaited<ReturnType<typeof createTestApp>>;
beforeAll(async () => {
  server = await createTestApp();
});
afterAll(async () => server?.dispose());
beforeEach(async () => {
  await server.reset();
  server.store.subscribeEveryone = false;
});

async function session(action: "sign-up" | "sign-in", email = "ana@example.com") {
  const headers = {
    "content-type": "application/json",
    [appOriginHeader]: phoneOrigins[0]!,
    [tokenSessionHeader]: "true",
  };
  const response = await server.fetch(`${testOrigin}/api/auth/${action}/email`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: "Ana",
      email,
      password: "correct horse battery",
    }),
  });
  expect(response.status).toBe(200);
  const authorization = `Bearer ${response.headers.get("set-auth-token")}`;
  const { user } = (await response.json()) as { user: { id: string } };
  return {
    accountId: user.id,
    call: (method: string, path: string, body?: unknown) =>
      server.fetch(`${testOrigin}/api${path}`, {
        method,
        headers: { ...headers, authorization },
        body: JSON.stringify(body),
      }),
  };
}

function groceries(count: number) {
  const date = "2024-03-01T12:00:00.000Z";
  const common = { kind: "simple", createdAt: date, updatedAt: date };
  return {
    ...common,
    name: "Groceries",
    icon: "list",
    color: "stone",
    hideCheckboxes: false,
    showTotal: false,
    showCompleted: true,
    itemSort: { by: "manual", ascending: true },
    tags: ["Fresh", "Frozen"],
    items: Array.from({ length: count }, (_, index) => ({
      ...common,
      name: `Item ${index}`,
      done: true,
      notes: "",
      url: null,
      tag: null,
    })),
  };
}

test("two sessions cannot both spend the last list, item or tag slot", async () => {
  const phone = await session("sign-up");
  const desktop = await session("sign-in");
  const lists = [groceries(99), { ...groceries(0), name: "Trip" }];
  expect((await phone.call("POST", "/imports/v4", { lists })).status).toBe(201);
  const [first, second] = await server.imports.activeLists(phone.accountId);

  async function race(path: string, otherPath = path) {
    const responses = await Promise.all(
      [phone, desktop].map(({ call }, index) =>
        call("POST", index ? otherPath : path, {
          id: crypto.randomUUID(),
          name: `New ${index}`,
          ...(path === "/lists" ? { kind: "stepper" } : {}),
        }),
      ),
    );
    expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([201, 402]);
    expect(await responses.find(({ status }) => status === 402)!.json()).toMatchObject({
      error: "subscription_required",
    });
  }
  await race("/lists");
  await race(`/lists/${first}/tags`);
  await race(`/lists/${first}/items`, `/lists/${second}/items`);
  expect(await server.imports.activeLists(phone.accountId)).toHaveLength(3);
  expect(await server.lists.tags(first!)).toHaveLength(3);
  expect(await server.rowsIn("items")).toBe(100);
});

test("a selection change stops an edit already prepared on another device", async () => {
  const phone = await session("sign-up");
  const desktop = await session("sign-in");
  await phone.call("POST", "/imports/v4", { lists: [groceries(1)] });
  const [id] = await server.imports.activeLists(phone.accountId);
  const edit = await server.lists.forV4Owner(phone.accountId, id, true);
  const path = "/imports/v4/active-lists";
  expect((await desktop.call("PUT", path, { listIds: [] })).status).toBe(200);
  await expect(edit.deleteList(id!)).rejects.toMatchObject({ code: "subscription_required" });
  expect(await (await phone.call("GET", path)).json()).toEqual({ listIds: [] });
  expect(await server.lists.itemRecords(id!)).toHaveLength(1);
  expect(await server.lists.tags(id!)).toHaveLength(2);
});

test("an owner can clear all completed items in an over-limit import", async () => {
  const { call, accountId } = await session("sign-up");
  expect((await call("POST", "/imports/v4", { lists: [groceries(101)] })).status).toBe(201);
  const [id] = await server.imports.activeLists(accountId);
  const cleared = await call("POST", `/lists/${id}/items/bulk`, { action: "deleteCompleted" });
  expect(cleared.status).toBe(200);
  expect(await server.lists.itemRecords(id!)).toEqual([]);
});

test("deleting the last list preserves access and the new Stepper's fields round trip", async () => {
  const { call, accountId } = await session("sign-up");
  await call("POST", "/imports/v4", { lists: [groceries(1)] });
  const [original] = await server.imports.activeLists(accountId);
  expect((await call("DELETE", `/lists/${original}`)).status).toBe(204);
  expect(await (await call("GET", "/imports/v4/active-lists")).json()).toEqual({ listIds: [] });
  const id = crypto.randomUUID();
  const list = { id, name: "Shopping", kind: "stepper", hideCheckboxes: true, showTotal: true };
  expect((await call("POST", "/lists", list)).status).toBe(201);
  expect(await server.imports.activeLists(accountId)).toEqual([id]);
  const item = { id: crypto.randomUUID(), name: "Milk", count: 2.5, step: 0.5, done: true };
  expect((await call("POST", `/lists/${id}/items`, item)).status).toBe(201);
  expect(await (await call("GET", `/lists/${id}`)).json()).toMatchObject({
    ...list,
    items: [{ ...item, version: 1, notes: "", tagId: null, url: null }],
  });
  expect((await call("PATCH", `/lists/${id}`, { kind: "simple" })).status).toBe(200);
  expect(await server.imports.activeLists(accountId)).toEqual([id]);
  expect(await server.lists.itemRecords(id)).toMatchObject([{ ...item, kind: "simple" }]);
});

test("an editor cannot select a shared list or use either owner's allowance there", async () => {
  const owner = await session("sign-up");
  const email = "bea@example.com";
  const editor = await session("sign-up", email);
  for (const { call } of [owner, editor]) {
    expect((await call("POST", "/imports/v4", { lists: [groceries(1)] })).status).toBe(201);
  }
  const [listId] = await server.imports.activeLists(owner.accountId);
  const own = await server.imports.activeLists(editor.accountId);
  const createdAt = "2026-03-01T00:00:00.000Z";
  const sharing = sharingStore(server.db);
  const invitation = {
    id: crypto.randomUUID(),
    listId: listId!,
    email,
    invitedBy: owner.accountId,
    createdAt,
  };
  await sharing.insertInvitation(invitation);
  expect(await sharing.acceptInvitation(invitation, editor.accountId, createdAt)).toBe(true);
  expect((await editor.call("GET", `/lists/${listId}`)).status).toBe(200);
  expect(
    (await editor.call("PUT", "/imports/v4/active-lists", { listIds: [...own, listId] })).status,
  ).toBe(400);
  expect(await server.imports.activeLists(editor.accountId)).toEqual(own);
  const path = `/lists/${listId}/items`;
  const milk = { id: crypto.randomUUID(), name: "Milk" };
  const denied = await editor.call("POST", path, milk);
  expect(denied.status).toBe(402);
  expect(await denied.json()).toEqual({ error: "owner_subscription_required" });
  expect((await owner.call("POST", path, milk)).status).toBe(201);
  server.store.subscribe(owner.accountId);
  expect((await owner.call("GET", "/subscription")).status).toBe(200);
  expect((await editor.call("POST", path, { id: crypto.randomUUID(), name: "Eggs" })).status).toBe(
    201,
  );
});

test("free edits keep imported appearance and cannot change it during conversion", async () => {
  const { call, accountId } = await session("sign-up");
  const appearance = { icon: "cart", color: "green" };
  await call("POST", "/imports/v4", { lists: [{ ...groceries(1), ...appearance }] });
  const [id] = await server.imports.activeLists(accountId);
  const path = `/lists/${id}`;
  expect((await call("PATCH", path, { name: "Shop", ...appearance })).status).toBe(200);
  expect((await call("PATCH", path, { kind: "stepper", icon: "list" })).status).toBe(402);
  expect((await call("PATCH", path, { color: "stone" })).status).toBe(402);
  expect(await (await call("GET", path)).json()).toMatchObject({
    ...appearance,
    name: "Shop",
    kind: "simple",
    items: [{ kind: "simple" }],
  });
  const custom = { id: crypto.randomUUID(), name: "Home", kind: "simple", ...appearance };
  expect((await call("POST", "/lists", custom)).status).toBe(402);
  server.store.subscribe(accountId);
  expect((await call("GET", "/subscription")).status).toBe(200);
  expect(
    (await call("PATCH", path, { kind: "stepper", icon: "list", color: "stone" })).status,
  ).toBe(200);
  expect((await call("POST", "/lists", custom)).status).toBe(201);
});
