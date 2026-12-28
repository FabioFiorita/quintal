import { randomUUID } from "node:crypto";
import { URL } from "node:url";
import { testDatabase } from "@quintal/api/testing";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { testAccountServer } from "@quintal/server/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createApp } from "./app.ts";
import { porcelain } from "./product.ts";
import { porcelainStores } from "./stores.ts";

const origin = "http://porcelain.test";

async function testApp() {
  const database = await testDatabase<D1Database>(new URL("../index.ts", import.meta.url).href);
  const own = porcelainStores(database.db);
  return testAccountServer(porcelain, { database, origin, app: createApp(), own });
}

let server: Awaited<ReturnType<typeof testApp>>;
beforeAll(async () => {
  server = await testApp();
});
afterAll(() => server.dispose());
beforeEach(() => server.reset());

const json = { "content-type": "application/json" };

async function signUp(email: string) {
  const answered = await server.fetch(`${origin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { ...json, origin, [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  const authorization = `Bearer ${answered.headers.get("set-auth-token")}`;
  return async (method: string, path: string, body?: unknown) =>
    server.fetch(`${origin}/api${path}`, {
      method,
      headers: { ...json, authorization },
      body: body === undefined ? null : JSON.stringify(body),
    });
}

test("nothing answers without an account", async () => {
  for (const path of ["/machines", "/preferences"]) {
    const refused = await server.fetch(`${origin}/api${path}`);
    expect(refused.status, path).toBe(401);
    expect(await refused.json()).toEqual({ error: "not_signed_in" });
  }
});

test("each account sees only its own machines and preferences", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const machineId = randomUUID();
  const machine = {
    name: "Workshop",
    tailscaleUrl: "http://workshop.example.ts.net:4920",
    lanUrl: null,
    protocolVersion: 1,
  };
  expect((await ana("PUT", `/machines/${machineId}`, machine)).status).toBe(200);
  await ana("PUT", `/machines/${machineId}`, { ...machine, name: "Attic" });
  expect(await (await ana("GET", "/machines")).json()).toEqual({
    machines: [{ ...machine, name: "Attic", id: machineId, lastSeenAt: expect.any(String) }],
  });
  expect(await (await bia("GET", "/machines")).json()).toEqual({ machines: [] });
  await bia("DELETE", `/machines/${machineId}`);
  expect(await server.rowsIn("machines")).toBe(1);

  const chosen = { theme: "dark", language: "pt-BR", defaultMachineId: machineId };
  await ana("PUT", "/preferences", chosen);
  expect(await (await ana("GET", "/preferences")).json()).toEqual(chosen);
  expect(await (await bia("GET", "/preferences")).json()).toMatchObject({ theme: "system" });
});
