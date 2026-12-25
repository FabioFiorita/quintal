import { appOriginHeader, tokenSessionHeader } from "@quintal/auth/contracts";
import { phoneOrigins, type AssistantScope, type SearchResults } from "@tastik/contracts";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const [phoneOrigin = ""] = phoneOrigins;
const start = "2026-03-01T12:00:00.000Z";
const callback = "https://assistant.example/callback";
let server: Awaited<ReturnType<typeof createTestApp>>;
let clock = start;

beforeAll(async () => {
  server = await createTestApp({ now: () => clock });
});

afterAll(async () => server?.dispose());

beforeEach(async () => {
  clock = start;
  await server.reset();
});

function minutesLater(minutes: number) {
  clock = new Date(Date.parse(clock) + minutes * 60_000).toISOString();
}

async function person(email = "ana@example.com") {
  const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [tokenSessionHeader]: "true",
      [appOriginHeader]: phoneOrigin,
    },
    body: JSON.stringify({ email, password: "correct horse battery", name: "Ana" }),
  });
  expect(signUp.status).toBe(200);
  const { user } = (await signUp.json()) as { user: { id: string } };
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
    accountId: user.id,
    call,
    async json<Body = Record<string, unknown>>(method: string, path: string, body?: unknown) {
      const response = await call(method, path, body);
      expect(response.ok, `${method} ${path} answered ${response.status}`).toBe(true);
      return (await response.json()) as Body;
    },
  };
}

type Person = Awaited<ReturnType<typeof person>>;

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

async function pkcePair() {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(48)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

async function register(redirectUris = [callback], name: string | undefined = "Test Assistant") {
  const response = await server.fetch(`${testOrigin}/api/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ redirect_uris: redirectUris, client_name: name }),
  });
  return { response, body: (await response.json()) as Record<string, unknown> };
}

async function authorizeRequest(clientId: string, scope = "read write") {
  const { verifier, challenge } = await pkcePair();
  return {
    verifier,
    request: {
      response_type: "code",
      client_id: clientId,
      redirect_uri: callback,
      code_challenge: challenge,
      code_challenge_method: "S256",
      scope,
      state: "state-123",
      resource: `${testOrigin}/api/mcp`,
    },
  };
}

function tokenRequest(fields: Record<string, string>) {
  return server.fetch(`${testOrigin}/api/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
}

interface Tokens {
  access_token: string;
  refresh_token: string;
  scope: string;
  token_type: string;
  expires_in: number;
}

async function approvedCode(owner: Person, scope: AssistantScope) {
  const { body: client } = await register();
  const clientId = String(client["client_id"]);
  const { verifier, request } = await authorizeRequest(clientId);
  const { redirectTo } = await owner.json<{ redirectTo: string }>(
    "POST",
    "/oauth/authorize/approve",
    { request, scope },
  );
  const answer = new URL(redirectTo);
  expect(`${answer.origin}${answer.pathname}`).toBe(callback);
  expect(answer.searchParams.get("state")).toBe("state-123");
  expect(answer.searchParams.get("iss")).toBe(testOrigin);
  return { clientId, verifier, code: answer.searchParams.get("code") ?? "" };
}

function exchange(clientId: string, code: string, verifier: string) {
  return tokenRequest({
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: callback,
    client_id: clientId,
    resource: `${testOrigin}/api/mcp`,
  });
}

async function connect(owner: Person, scope: AssistantScope) {
  const { clientId, verifier, code } = await approvedCode(owner, scope);
  const response = await exchange(clientId, code, verifier);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return { clientId, tokens: (await response.json()) as Tokens };
}

let requestId = 0;

function mcp(token: string | undefined, method: string, params?: unknown, headers = {}) {
  requestId += 1;
  return server.fetch(`${testOrigin}/api/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-11-25",
      ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: requestId, method, params }),
  });
}

interface ToolAnswer {
  isError?: boolean;
  structuredContent: Record<string, unknown>;
  content: { type: string; text: string }[];
}

async function tool<Result = Record<string, unknown>>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) {
  const response = await mcp(token, "tools/call", { name, arguments: args });
  expect(response.status, `${name} answered ${response.status}`).toBe(200);
  const body = (await response.json()) as { result: ToolAnswer };
  expect(JSON.parse(body.result.content[0]?.text ?? "null")).toEqual(body.result.structuredContent);
  return body.result as ToolAnswer & { structuredContent: Result };
}

async function succeeded<Result = Record<string, unknown>>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) {
  const answer = await tool<Result>(token, name, args);
  expect(answer.isError, JSON.stringify(answer.structuredContent)).toBeUndefined();
  return answer.structuredContent;
}

interface ListDetail {
  id: string;
  name: string;
  kind: string;
  color: string;
  items: {
    id: string;
    name: string;
    done?: boolean;
    tagId: string | null;
    notes: string;
    amount?: number;
  }[];
  tags: { id: string; name: string }[];
  attachments: { id: string; itemId: string; name: string; type: string; size: number }[];
}

function png(length: number) {
  const bytes = new Uint8Array(length);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return new Blob([bytes], { type: "image/png" });
}

describe("discovery", () => {
  test("an MCP call without a token points at the protected resource metadata", async () => {
    const response = await mcp(undefined, "initialize", { protocolVersion: "2025-11-25" });
    expect(response.status).toBe(401);
    const challenge = response.headers.get("www-authenticate") ?? "";
    const metadataUrl = /resource_metadata="([^"]+)"/.exec(challenge)?.[1] ?? "";
    expect(metadataUrl).toBe(`${testOrigin}/.well-known/oauth-protected-resource/api/mcp`);

    const resource = (await (await server.fetch(metadataUrl)).json()) as Record<string, unknown>;
    expect(resource).toMatchObject({
      resource: `${testOrigin}/api/mcp`,
      authorization_servers: [testOrigin],
      scopes_supported: ["read", "write"],
    });
    const root = await server.fetch(`${testOrigin}/.well-known/oauth-protected-resource`);
    expect(await root.json()).toEqual(resource);

    const issuer = await server.fetch(`${testOrigin}/.well-known/oauth-authorization-server`);
    expect(await issuer.json()).toMatchObject({
      issuer: testOrigin,
      authorization_endpoint: `${testOrigin}/app/connect`,
      token_endpoint: `${testOrigin}/api/oauth/token`,
      registration_endpoint: `${testOrigin}/api/oauth/register`,
      code_challenge_methods_supported: ["S256"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      token_endpoint_auth_methods_supported: ["none"],
    });
  });

  test("registration refuses redirect URIs a browser could be sent to by anyone", async () => {
    for (const uri of [
      "http://evil.example/callback",
      "javascript:alert(1)",
      "https://assistant.example/callback#fragment",
      "not a url",
    ]) {
      const { response, body } = await register([uri]);
      expect(response.status, uri).toBe(400);
      expect(body["error"]).toBe("invalid_redirect_uri");
    }
    for (const uri of ["http://127.0.0.1:33418/callback", "cursor://anysphere.cursor/oauth"]) {
      expect((await register([uri])).response.status, uri).toBe(201);
    }
  });
});

describe("AI-1 connecting with OAuth 2.1 and PKCE", () => {
  test("read only: reads work, writes are refused and change nothing", async () => {
    const ana = await person();
    await ana.json("POST", "/lists", {
      id: crypto.randomUUID(),
      name: "Groceries",
      kind: "simple",
    });
    const { tokens } = await connect(ana, "read");
    expect(tokens).toMatchObject({ token_type: "Bearer", scope: "read", expires_in: 3600 });

    const listed = await mcp(tokens.access_token, "tools/list");
    const { result } = (await listed.json()) as { result: { tools: { name: string }[] } };
    expect(result.tools.map((entry) => entry.name)).toEqual(["list_lists", "get_list", "search"]);

    const { lists } = await succeeded<{ lists: { name: string }[] }>(
      tokens.access_token,
      "list_lists",
    );
    expect(lists.map((list) => list.name)).toEqual(["Groceries"]);
    await succeeded(tokens.access_token, "search", { query: "groc" });

    for (const [name, args] of [
      ["create_list", { name: "Packing" }],
      ["add_items", { listId: crypto.randomUUID(), items: [{ name: "Milk" }] }],
      ["toggle_item", { listId: crypto.randomUUID(), itemId: crypto.randomUUID(), done: true }],
    ] as const) {
      const refused = await mcp(tokens.access_token, "tools/call", { name, arguments: args });
      expect(refused.status, name).toBe(403);
      expect(refused.headers.get("www-authenticate")).toContain('error="insufficient_scope"');
      expect(await refused.json()).toMatchObject({ error: { message: "insufficient_scope" } });
    }
    expect(await server.rowsIn("lists")).toBe(1);
    expect(await server.rowsIn("items")).toBe(0);
  });

  test("read and change: writes work", async () => {
    const ana = await person();
    const { tokens } = await connect(ana, "read write");
    expect(tokens.scope).toBe("read write");
    const initialized = await mcp(tokens.access_token, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    expect(await initialized.json()).toMatchObject({
      result: { protocolVersion: "2025-06-18", capabilities: { tools: {} } },
    });
    const notified = await server.fetch(`${testOrigin}/api/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${tokens.access_token}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    expect(notified.status).toBe(202);

    await succeeded(tokens.access_token, "create_list", { name: "Packing" });
    expect(await server.rowsIn("lists")).toBe(1);
  });

  test("a wrong PKCE verifier is refused, and the code works only once", async () => {
    const ana = await person();
    const wrong = await approvedCode(ana, "read write");
    const refused = await exchange(wrong.clientId, wrong.code, (await pkcePair()).verifier);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: "invalid_grant" });
    expect((await exchange(wrong.clientId, wrong.code, wrong.verifier)).status).toBe(400);

    const right = await approvedCode(ana, "read write");
    expect((await exchange(right.clientId, right.code, right.verifier)).status).toBe(200);
    expect((await exchange(right.clientId, right.code, right.verifier)).status).toBe(400);
    expect(await server.rowsIn("assistants")).toBe(1);
  });

  test("a code expires after 5 minutes", async () => {
    const ana = await person();
    const { clientId, code, verifier } = await approvedCode(ana, "read");
    minutesLater(6);
    expect((await exchange(clientId, code, verifier)).status).toBe(400);
  });

  test("the consent screen sees the request, and refuses one for another redirect", async () => {
    const ana = await person();
    const { body: client } = await register();
    const { request } = await authorizeRequest(String(client["client_id"]), "read");
    const query = new URLSearchParams(request).toString();
    expect(await ana.json("GET", `/oauth/authorize?${query}`)).toEqual({
      clientName: "Test Assistant",
      redirectHost: "assistant.example",
      requestedScope: "read",
    });

    const elsewhere = new URLSearchParams({ ...request, redirect_uri: "https://evil.example/cb" });
    const refused = await ana.call("GET", `/oauth/authorize?${elsewhere.toString()}`);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: "oauth_request_invalid" });

    const unknown = new URLSearchParams({ ...request, client_id: crypto.randomUUID() });
    expect((await ana.call("GET", `/oauth/authorize?${unknown.toString()}`)).status).toBe(400);

    const signedOut = await server.fetch(`${testOrigin}/api/oauth/authorize?${query}`);
    expect(signedOut.status).toBe(401);
  });

  test("denying sends the assistant access_denied and connects nothing", async () => {
    const ana = await person();
    const { body: client } = await register();
    const { request } = await authorizeRequest(String(client["client_id"]));
    const { redirectTo } = await ana.json<{ redirectTo: string }>("POST", "/oauth/authorize/deny", {
      request,
    });
    const answer = new URL(redirectTo);
    expect(answer.searchParams.get("error")).toBe("access_denied");
    expect(answer.searchParams.get("state")).toBe("state-123");
    expect(answer.searchParams.has("code")).toBe(false);
    expect(await server.rowsIn("oauth_codes")).toBe(0);
  });

  test("a refresh token works once and gives a working access token", async () => {
    const ana = await person();
    const { clientId, tokens } = await connect(ana, "read");
    minutesLater(61);
    const expired = await mcp(tokens.access_token, "tools/list");
    expect(expired.status).toBe(401);
    expect(expired.headers.get("www-authenticate")).toContain('error="invalid_token"');

    const refresh = { grant_type: "refresh_token", client_id: clientId };
    const renewed = await tokenRequest({ ...refresh, refresh_token: tokens.refresh_token });
    expect(renewed.status).toBe(200);
    const next = (await renewed.json()) as Tokens;
    expect(next.scope).toBe("read");
    expect((await mcp(next.access_token, "tools/list")).status).toBe(200);

    const replayed = await tokenRequest({ ...refresh, refresh_token: tokens.refresh_token });
    expect(replayed.status).toBe(400);
    expect(await replayed.json()).toMatchObject({ error: "invalid_grant" });
  });

  test("a leaked token can't do the other token's job or renew for another assistant", async () => {
    const { clientId, tokens } = await connect(await person(), "read write");
    expect((await mcp(tokens.refresh_token, "tools/list")).status).toBe(401);

    const { body: other } = await register();
    for (const [client_id, refresh_token] of [
      [clientId, tokens.access_token],
      [String(other["client_id"]), tokens.refresh_token],
    ] as const) {
      const renewed = await tokenRequest({ grant_type: "refresh_token", client_id, refresh_token });
      expect(await renewed.json()).toMatchObject({ error: "invalid_grant" });
    }
  });
});

describe("tools", () => {
  let ana: Person;
  let token: string;

  beforeEach(async () => {
    ana = await person();
    token = (await connect(ana, "read write")).tokens.access_token;
  });

  test("tools distinguish reads, additions and overwrites in the private workspace", async () => {
    const response = await mcp(token, "tools/list");
    const read = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
    const add = { ...read, readOnlyHint: false };
    const overwrite = { ...add, destructiveHint: true };
    expect(await response.json()).toMatchObject({
      result: {
        tools: [
          { name: "list_lists", annotations: read },
          { name: "get_list", annotations: read },
          { name: "search", annotations: read },
          { name: "create_list", annotations: add },
          { name: "add_items", annotations: add },
          { name: "update_item", annotations: overwrite },
          { name: "toggle_item", annotations: overwrite },
          { name: "create_attachment_upload_link", annotations: add },
        ],
      },
    });
  });

  test("AI-2 create_list makes the list with its items and tag in one call", async () => {
    const created = await succeeded<{ id: string }>(token, "create_list", {
      name: "Groceries",
      kind: "calculator",
      icon: "cart",
      color: "green",
      tags: ["Dairy"],
      items: [
        { name: "Milk", amount: 4.5, tag: "dairy" },
        { name: "Eggs", amount: 12 },
        { name: "Bread", notes: "Whole grain" },
      ],
    });
    expect(created).not.toHaveProperty("members");
    expect(created).not.toHaveProperty("items.0.addedBy");
    const list = await ana.json<ListDetail>("GET", `/lists/${created.id}`);
    expect(list).toMatchObject({ name: "Groceries", kind: "calculator", color: "green" });
    expect(list.tags.map((tag) => tag.name)).toEqual(["Dairy"]);
    expect(
      list.items.map((item) => [item.name, item.amount, item.tagId === list.tags[0]?.id]),
    ).toEqual([
      ["Milk", 4.5, true],
      ["Eggs", 12, false],
      ["Bread", 0, false],
    ]);
  });

  test("a create_list that breaks a rule creates nothing", async () => {
    const refused = await tool(token, "create_list", {
      name: "Chores",
      kind: "simple",
      items: [{ name: "Laundry", kind: "kanban" }],
    });
    expect(refused).toMatchObject({
      isError: true,
      structuredContent: { error: "item_kind_not_allowed" },
    });
    const invalid = await tool(token, "create_list", { name: "" });
    expect(invalid).toMatchObject({ isError: true, structuredContent: { error: "invalid_input" } });
    expect(await server.rowsIn("lists")).toBe(0);
  });

  test("AI-3 add_items, update_item and toggle_item change the list and tell the live room", async () => {
    const list = await ana.json<{ id: string }>("POST", "/lists", {
      id: crypto.randomUUID(),
      name: "Groceries",
      kind: "simple",
    });
    server.roomEvents.length = 0;
    const { items } = await succeeded<{ items: { id: string }[] }>(token, "add_items", {
      listId: list.id,
      items: [{ name: "Milk" }, { name: "Eggs", tag: "Dairy" }],
    });
    const [milk, eggs] = items;
    expect(items[0]).not.toHaveProperty("addedBy");
    const updated = await succeeded(token, "update_item", {
      listId: list.id,
      itemId: milk?.id,
      name: "Oat milk",
      notes: "The barista one",
    });
    const ticked = await succeeded(token, "toggle_item", {
      listId: list.id,
      itemId: eggs?.id,
      done: true,
    });
    expect(updated).not.toHaveProperty("item.addedBy");
    expect(ticked).not.toHaveProperty("item.addedBy");
    expect(ticked).toMatchObject({ item: { id: eggs?.id, done: true } });

    const detail = await ana.json<ListDetail>("GET", `/lists/${list.id}`);
    expect(detail.items.map(({ name, done, notes }) => ({ name, done, notes }))).toEqual([
      { name: "Oat milk", done: false, notes: "The barista one" },
      { name: "Eggs", done: true, notes: "" },
    ]);
    expect(detail.tags.map((tag) => tag.name)).toEqual(["Dairy"]);
    expect(server.roomEvents).toEqual([
      { changed: list.id },
      { changed: list.id },
      { changed: list.id },
    ]);
  });

  test("AI-4 a file uploaded through the link lands on the item, and the link works once", async () => {
    const list = await succeeded<{ id: string; items: { id: string }[] }>(token, "create_list", {
      name: "Side project",
      items: [{ name: "Landing page" }],
    });
    const itemId = list.items[0]?.id;
    const file = png(64);
    const link = await succeeded<{
      uploadUrl: string;
      method: string;
      headers: Record<string, string>;
    }>(token, "create_attachment_upload_link", {
      listId: list.id,
      itemId,
      filename: "screenshot.png",
      contentType: "image/png",
      size: file.size,
    });
    expect(link.method).toBe("PUT");
    expect(link.uploadUrl.startsWith(`${testOrigin}/api/mcp/uploads/`)).toBe(true);
    server.roomEvents.length = 0;

    const mismatched = await server.fetch(link.uploadUrl, {
      method: "PUT",
      headers: { "content-type": "image/jpeg" },
      body: file,
    });
    expect(mismatched.status).toBe(400);

    const uploaded = await server.fetch(link.uploadUrl, {
      method: "PUT",
      headers: link.headers,
      body: file,
    });
    expect(uploaded.status).toBe(201);
    const receipt = await uploaded.json();
    expect(receipt).toMatchObject({ itemId, name: "screenshot.png" });
    expect(receipt).not.toHaveProperty("addedBy");
    const shown = await succeeded(token, "get_list", { listId: list.id });
    expect(shown.attachments).toEqual([receipt]);
    expect(server.roomEvents).toEqual([{ changed: list.id }]);

    const detail = await ana.json<ListDetail>("GET", `/lists/${list.id}`);
    expect(detail.attachments).toMatchObject([
      { itemId, name: "screenshot.png", type: "image/png", size: 64, addedBy: ana.accountId },
    ]);
    const stored = await ana.call(
      "GET",
      `/lists/${list.id}/items/${itemId}/attachments/${detail.attachments[0]?.id}/file`,
    );
    expect(new Uint8Array(await stored.arrayBuffer())).toEqual(
      new Uint8Array(await file.arrayBuffer()),
    );

    const again = await server.fetch(link.uploadUrl, {
      method: "PUT",
      headers: link.headers,
      body: file,
    });
    expect(again.status).toBe(410);
    expect(await again.json()).toEqual({ error: "upload_link_expired" });
    expect(await server.rowsIn("attachments")).toBe(1);
  });

  test("an upload link expires after 10 minutes, and a file over the cap gets no link", async () => {
    const list = await succeeded<{ id: string; items: { id: string }[] }>(token, "create_list", {
      name: "Side project",
      items: [{ name: "Landing page" }],
    });
    const target = {
      listId: list.id,
      itemId: list.items[0]?.id,
      filename: "a.png",
      contentType: "image/png",
    };
    const link = await succeeded<{ uploadUrl: string; headers: Record<string, string> }>(
      token,
      "create_attachment_upload_link",
      { ...target, size: 8 },
    );
    minutesLater(11);
    const late = await server.fetch(link.uploadUrl, {
      method: "PUT",
      headers: link.headers,
      body: png(8),
    });
    expect(late.status).toBe(410);

    const tooLarge = await tool(token, "create_attachment_upload_link", {
      ...target,
      size: 26 * 1024 * 1024,
    });
    expect(tooLarge).toMatchObject({
      isError: true,
      structuredContent: { error: "file_too_large" },
    });
  });

  test("AI-5 search keeps the app's matches without item attribution", async () => {
    await succeeded(token, "create_list", {
      name: "Groceries",
      tags: ["Milk run"],
      items: [{ name: "Milk" }, { name: "Bread", notes: "goes with milk" }, { name: "Eggs" }],
    });
    await succeeded(token, "create_list", { name: "Milkshake ideas" });
    const fromApp = await ana.json<SearchResults>("GET", "/search?q=milk");
    const results = fromApp.results.map((result) => {
      if (result.match !== "item") return result;
      const { addedBy, ...item } = result.item;
      expect(addedBy).toBe(ana.accountId);
      return { ...result, item };
    });
    const fromAssistant = await succeeded(token, "search", { query: "milk" });
    expect(fromAssistant).toEqual({ results, more: fromApp.more });
    expect((fromAssistant as { results: unknown[] }).results).toHaveLength(4);
  });

  test("AI-6 disconnecting an assistant refuses its next call", async () => {
    const connected = await ana.json<{ id: string; clientName: string; scope: string }[]>(
      "GET",
      "/account/assistants",
    );
    expect(connected).toMatchObject([
      { clientName: "Test Assistant", scope: "read write", connectedAt: start, lastUsedAt: null },
    ]);
    await succeeded(token, "list_lists");
    expect(
      (await ana.json<{ lastUsedAt: string }[]>("GET", "/account/assistants"))[0]?.lastUsedAt,
    ).toBe(start);

    const removed = await ana.call("DELETE", `/account/assistants/${connected[0]?.id}`);
    expect(removed.status).toBe(204);
    expect((await mcp(token, "tools/list")).status).toBe(401);
    expect(await ana.json("GET", "/account/assistants")).toEqual([]);
    expect(await server.rowsIn("assistant_tokens")).toBe(0);
    expect((await ana.call("DELETE", `/account/assistants/${connected[0]?.id}`)).status).toBe(404);
  });

  test("another account can't disconnect someone else's assistant", async () => {
    const [connected] = await ana.json<{ id: string }[]>("GET", "/account/assistants");
    const bea = await person("bea@example.com");
    expect((await bea.call("DELETE", `/account/assistants/${connected?.id}`)).status).toBe(404);
    expect((await mcp(token, "tools/list")).status).toBe(200);
  });

  test("a lapsed subscriber's assistant can read, and every change asks for a subscription", async () => {
    server.store.subscribeEveryone = false;
    server.store.subscribe(ana.accountId, "2026-03-01T12:05:00.000Z");
    const list = await succeeded<{ id: string; items: { id: string }[] }>(token, "create_list", {
      name: "Groceries",
      items: [{ name: "Milk" }],
    });
    const itemId = list.items[0]?.id;
    const link = await succeeded<{ uploadUrl: string; headers: Record<string, string> }>(
      token,
      "create_attachment_upload_link",
      { listId: list.id, itemId, filename: "a.png", contentType: "image/png", size: 8 },
    );
    minutesLater(6);
    server.store.end(ana.accountId);

    await succeeded(token, "list_lists");
    await succeeded(token, "get_list", { listId: list.id });
    await succeeded(token, "search", { query: "milk" });
    for (const [name, args] of [
      ["create_list", { name: "Packing" }],
      ["add_items", { listId: list.id, items: [{ name: "Eggs" }] }],
      ["update_item", { listId: list.id, itemId, name: "Oat milk" }],
      ["toggle_item", { listId: list.id, itemId, done: true }],
      [
        "create_attachment_upload_link",
        { listId: list.id, itemId, filename: "b.png", contentType: "image/png", size: 8 },
      ],
    ] as const) {
      expect(await tool(token, name, args), name).toMatchObject({
        isError: true,
        structuredContent: { error: "subscription_required" },
      });
    }
    const upload = await server.fetch(link.uploadUrl, {
      method: "PUT",
      headers: link.headers,
      body: png(8),
    });
    expect(upload.status).toBe(402);
    expect(await server.rowsIn("lists")).toBe(1);
    expect(await server.rowsIn("items")).toBe(1);
    expect(await server.rowsIn("attachments")).toBe(0);
    expect(await ana.json("GET", "/account/assistants")).toHaveLength(1);
  });

  async function shareGroceries(bea: Awaited<ReturnType<typeof person>>) {
    for (const email of ["ana@example.com", "bea@example.com"]) {
      const verified = await server.fetch(server.lastEmail(email, "verify_email")?.link ?? "");
      expect(verified.status).toBeLessThan(400);
    }
    const list = await ana.json<{ id: string }>("POST", "/lists", {
      id: crypto.randomUUID(),
      name: "Groceries",
      kind: "simple",
    });
    const milk = await ana.json<{ id: string }>("POST", `/lists/${list.id}/items`, {
      id: crypto.randomUUID(),
      name: "Milk",
    });
    const invitation = await ana.json<{ id: string }>("POST", `/lists/${list.id}/invitations`, {
      email: "bea@example.com",
    });
    await bea.json("POST", `/invitations/${invitation.id}/accept`);
    return { list, milk };
  }

  test("an editor sees shared items without the roster or author account IDs", async () => {
    const bea = await person("bea@example.com");
    const { list, milk } = await shareGroceries(bea);
    const rest = await bea.json("GET", `/lists/${list.id}`);
    expect(rest).toMatchObject({
      members: [{ id: ana.accountId }, { id: bea.accountId }],
      items: [{ id: milk.id, addedBy: ana.accountId }],
    });
    const { tokens } = await connect(bea, "read");
    const shown = await succeeded(tokens.access_token, "get_list", { listId: list.id });
    expect(shown).toMatchObject({
      shared: true,
      role: "editor",
      items: [{ id: milk.id, name: "Milk" }],
    });
    expect(shown).not.toHaveProperty("members");
    expect(shown).not.toHaveProperty("items.0.addedBy");
  });

  test("a subscribed editor's assistant can read a list whose owner lapsed, and every change to it says the owner's subscription lapsed", async () => {
    server.store.subscribeEveryone = false;
    server.store.subscribe(ana.accountId, "2026-03-01T12:01:00.000Z");
    const bea = await person("bea@example.com");
    server.store.subscribe(bea.accountId);
    const { list, milk } = await shareGroceries(bea);
    const beas = (await connect(bea, "read write")).tokens.access_token;
    const target = { listId: list.id, itemId: milk.id };
    const link = await succeeded<{ uploadUrl: string; headers: Record<string, string> }>(
      beas,
      "create_attachment_upload_link",
      { ...target, filename: "a.png", contentType: "image/png", size: 8 },
    );
    minutesLater(2);
    server.store.end(ana.accountId);

    await succeeded(beas, "get_list", { listId: list.id });
    for (const [name, args] of [
      ["add_items", { listId: list.id, items: [{ name: "Eggs" }] }],
      ["update_item", { ...target, name: "Oat milk" }],
      ["toggle_item", { ...target, done: true }],
      [
        "create_attachment_upload_link",
        { ...target, filename: "b.png", contentType: "image/png", size: 8 },
      ],
    ] as const) {
      expect(await tool(beas, name, args), name).toMatchObject({
        isError: true,
        structuredContent: { error: "owner_subscription_required" },
      });
    }
    const upload = await server.fetch(link.uploadUrl, {
      method: "PUT",
      headers: link.headers,
      body: png(8),
    });
    expect(upload.status).toBe(402);
    expect(await upload.json()).toEqual({ error: "owner_subscription_required" });
    await succeeded(beas, "create_list", { name: "Packing" });
    expect(await server.rowsIn("items")).toBe(1);
    expect(await server.rowsIn("attachments")).toBe(0);
  });

  test("deleting the account deletes every assistant, token, code and upload link", async () => {
    const list = await succeeded<{ id: string; items: { id: string }[] }>(token, "create_list", {
      name: "Groceries",
      items: [{ name: "Milk" }],
    });
    await succeeded(token, "create_attachment_upload_link", {
      listId: list.id,
      itemId: list.items[0]?.id,
      filename: "a.png",
      contentType: "image/png",
      size: 8,
    });
    await approvedCode(ana, "read");
    for (const table of [
      "assistants",
      "assistant_tokens",
      "oauth_codes",
      "assistant_uploads",
    ] as const) {
      expect(await server.rowsIn(table), table).toBeGreaterThan(0);
    }
    expect((await ana.call("POST", "/auth/delete-user", {})).status).toBe(200);
    for (const table of [
      "assistants",
      "assistant_tokens",
      "oauth_codes",
      "assistant_uploads",
    ] as const) {
      expect(await server.rowsIn(table), table).toBe(0);
    }
    expect((await mcp(token, "tools/list")).status).toBe(401);
  });

  test("expired tokens and codes are cleaned up, and a registered assistant can connect again", async () => {
    const { clientId, verifier, code } = await approvedCode(ana, "read");
    const [connected] = await ana.json<{ id: string }[]>("GET", "/account/assistants");
    expect((await ana.call("DELETE", `/account/assistants/${connected?.id}`)).status).toBe(204);
    minutesLater(91 * 24 * 60);
    await server.removeExpiredAccess();
    expect(await server.rowsIn("oauth_codes")).toBe(0);
    expect(await server.rowsIn("assistant_tokens")).toBe(0);
    expect((await exchange(clientId, code, verifier)).status).toBe(400);

    const { request } = await authorizeRequest(clientId);
    const query = new URLSearchParams(request).toString();
    expect((await ana.call("GET", `/oauth/authorize?${query}`)).status).toBe(200);
  });
});

describe("the MCP endpoint", () => {
  test("refuses another site's origin, batches, unknown versions and GET", async () => {
    const ana = await person();
    const { tokens } = await connect(ana, "read");
    const lookalike = { origin: `${testOrigin}.evil.example` };
    expect((await mcp(tokens.access_token, "tools/list", undefined, lookalike)).status).toBe(403);
    expect(
      (await mcp(tokens.access_token, "tools/list", undefined, { origin: "https://evil.example" }))
        .status,
    ).toBe(403);
    const unsupported = await mcp(tokens.access_token, "tools/list", undefined, {
      "mcp-protocol-version": "2026-07-28",
    });
    expect(unsupported.status).toBe(400);
    expect(await unsupported.json()).toMatchObject({
      error: { code: -32022, data: { supported: ["2025-11-25", "2025-06-18", "2025-03-26"] } },
    });
    const batch = await server.fetch(`${testOrigin}/api/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${tokens.access_token}`,
      },
      body: JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "ping" }]),
    });
    expect(batch.status).toBe(400);
    const get = await server.fetch(`${testOrigin}/api/mcp`, {
      headers: { authorization: `Bearer ${tokens.access_token}` },
    });
    expect(get.status).toBe(405);
    const unknownTool = await mcp(tokens.access_token, "tools/call", { name: "drop_tables" });
    expect(await unknownTool.json()).toMatchObject({ error: { code: -32602 } });
  });
});
