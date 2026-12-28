import { randomUUID } from "node:crypto";
import { URL } from "node:url";
import type { SyncedTopic } from "@porcelain/contracts";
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

const at = "2026-01-05T12:00:00.000Z";

function snapshot(version = 1): SyncedTopic {
  const projectId = "6f0c9c43-6c0c-4c0a-9d43-0f6f4c9b1a01";
  return {
    project: {
      id: projectId,
      name: "Fixture",
      defaultBranch: "main",
      machineId: "6f0c9c43-6c0c-4c0a-9d43-0f6f4c9b1a02",
      syncMode: "synced",
    },
    topic: {
      id: "6f0c9c43-6c0c-4c0a-9d43-0f6f4c9b1a03",
      projectId,
      slug: "retries",
      title: `Fewer retries, take ${version}`,
      summary: "",
      branch: "feature",
      baseRef: "main",
      prNumber: null,
      prUrl: null,
      prTitle: null,
      status: "open",
      version,
      headSha: "a".repeat(40),
      createdAt: at,
      updatedAt: at,
    },
    claims: [],
    metrics: [],
  };
}

test("nothing answers without an account", async () => {
  for (const path of ["/machines", "/preferences", "/synced-topics"]) {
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

test("refuses anything from a local-only project and keeps nothing of it", async () => {
  const ana = await signUp("ana@example.com");
  const { project, ...rest } = snapshot();
  const { syncMode: _syncMode, ...unsaid } = project;
  for (const wrong of [{ ...project, syncMode: "local_only" }, unsaid]) {
    const refused = await ana("POST", "/synced-topics", { ...rest, project: wrong });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: "local_only_project" });
  }
  expect(await server.rowsIn("synced_topics")).toBe(0);
});

test("keeps the newest version of a synced topic until its project is withdrawn", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  for (const version of [2, 3, 1]) {
    expect((await ana("POST", "/synced-topics", snapshot(version))).status).toBe(204);
  }
  expect(await (await ana("GET", "/synced-topics")).json()).toEqual({ topics: [snapshot(3)] });
  const withdraw = `/synced-projects/${snapshot().project.id}`;
  await bia("DELETE", withdraw);
  expect(await server.rowsIn("synced_topics")).toBe(1);
  await ana("DELETE", withdraw);
  expect(await server.rowsIn("synced_topics")).toBe(0);
});
