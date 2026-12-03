import { accountHeader, createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { createTastikClient } from "./http.ts";
import type { TastikClientSources } from "./local.ts";
import { testTastikClient } from "./testing.ts";

const url = "http://tastik.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: TastikClientSources;

beforeAll(async () => {
  server = await createTestApp({
    now: () => sources.now(),
    newId: () => sources.newId(),
    limits: () => sources.limits,
  });
  server.app.get("/broken/api/lists", (context) => context.json([{ name: "Packing" }]));
});

afterAll(async () => server?.dispose());

testTastikClient("HTTP client with local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return createTastikClient(url, { fetch: server.fetch });
});

function asAccount(account: string) {
  return createTastikClient(url, {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set(accountHeader, account);
      return server.fetch(input, { ...init, headers });
    },
  });
}

test("each account sees only its own lists", async () => {
  sources = { now: () => "2026-01-01T00:00:00.000Z", newId: () => crypto.randomUUID() };
  await server.reset();
  const ada = asAccount("ada");
  const grace = asAccount("grace");
  const list = await ada.createList({ name: "Packing", kind: "simple" });
  expect(await grace.listLists()).toEqual([]);
  await expect(grace.getList(list.id)).rejects.toMatchObject({ status: 404 });
  await expect(grace.createItem(list.id, { name: "Passport" })).rejects.toMatchObject({
    status: 404,
  });
  await expect(grace.deleteList(list.id)).rejects.toMatchObject({ status: 404 });
  expect(await ada.listLists()).toEqual([list]);
});

test("refuses every list call without an account", async () => {
  const signedOut = asAccount("");
  const result = signedOut.listLists();
  await expect(result).rejects.toBeInstanceOf(TastikApiError);
  await expect(result).rejects.toMatchObject({ status: 401, body: { error: "not_signed_in" } });
});

test("detects invalid response bodies at the HTTP boundary", async () => {
  const brokenClient = createTastikClient(`${url}/api/broken`, { fetch: server.fetch });
  const result = brokenClient.listLists();
  await expect(result).rejects.toBeInstanceOf(TastikContractError);
  await expect(result).rejects.toMatchObject({ status: 200 });
});
