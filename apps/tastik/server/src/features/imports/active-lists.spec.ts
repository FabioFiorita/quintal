import { appOriginHeader, tokenSessionHeader } from "@quintal/auth/contracts";
import { phoneOrigins } from "@tastik/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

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

test("without a subscription, an over-limit import can be cleared of completed items but not reopened", async () => {
  const { call, accountId } = await session("sign-up");
  expect((await call("POST", "/imports/v4", { lists: [groceries(101)] })).status).toBe(201);
  const [id] = await server.imports.activeLists(accountId);
  const reopened = await call("POST", `/lists/${id}/items/bulk`, { action: "reopen" });
  expect(reopened.status).toBe(402);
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

test("another account's list can't be chosen for free editing", async () => {
  const ana = await session("sign-up");
  const bea = await session("sign-up", "bea@example.com");
  for (const { call } of [ana, bea]) await call("POST", "/imports/v4", { lists: [groceries(1)] });
  const [hers] = await server.imports.activeLists(ana.accountId);
  const own = await server.imports.activeLists(bea.accountId);
  const chosen = await bea.call("PUT", "/imports/v4/active-lists", { listIds: [...own, hers] });
  expect(chosen.status).toBe(400);
  expect(await server.imports.activeLists(bea.accountId)).toEqual(own);
});
