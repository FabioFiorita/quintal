import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { appVersionGate } from "./app-version.ts";

function answering(...responses: (Response | Error)[]) {
  const sent: Headers[] = [];
  const send = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    sent.push(new Headers(init?.headers));
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next ?? new Response("{}");
  });
  return { send: send as unknown as typeof fetch, sent };
}

const updateRequired = () =>
  new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 });

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout"] }));
afterEach(() => vi.useRealTimers());

async function settles(promise: Promise<unknown>) {
  let settled = false;
  promise.then(
    () => (settled = true),
    () => (settled = true),
  );
  await vi.advanceTimersByTimeAsync(60_000);
  return settled;
}

test("sends the app's version with each request, keeping the request's own headers", async () => {
  const server = answering();
  const request = appVersionGate("5.0.0", { send: server.send }).fetch;
  await request("https://server.test/api/lists", { headers: { authorization: "Bearer token" } });
  expect(server.sent[0]?.get("app-version")).toBe("5.0.0");
  expect(server.sent[0]?.get("authorization")).toBe("Bearer token");
});

test("after the server asks for an update, holds every request so nothing fails or is dropped", async () => {
  const server = answering(updateRequired());
  const gate = appVersionGate("5.0.0", { send: server.send });
  const heard = vi.fn();
  gate.subscribe(heard);
  const request = gate.fetch;

  expect(await settles(request("https://server.test/api/lists/1/items", { method: "POST" }))).toBe(
    false,
  );
  expect(gate.updateRequired()).toBe(true);
  expect(heard).toHaveBeenCalledOnce();
  await expect(gate.whenRequired).resolves.toBeUndefined();

  expect(await settles(request("https://server.test/api/lists"))).toBe(false);
  expect(server.sent).toHaveLength(1);
});

test("a held request still ends when its caller cancels it", async () => {
  const request = appVersionGate("5.0.0", { send: answering(updateRequired()).send }).fetch;
  const cancel = new AbortController();
  const held = request("https://server.test/api/lists", { signal: cancel.signal });
  cancel.abort();
  await expect(held).rejects.toBeDefined();
});

test("never asks for an update on a network error, a server error or another refusal", async () => {
  const gate = appVersionGate(
    "5.0.0",
    answering(
      new TypeError("Network request failed"),
      new Response("{}", { status: 503 }),
      new Response(JSON.stringify({ error: "not_signed_in" }), { status: 401 }),
      new Response("Upgrade", { status: 426 }),
      new Response(JSON.stringify({ error: "something_else" }), { status: 426 }),
    ),
  );
  const request = gate.fetch;
  await expect(request("https://server.test/api/lists")).rejects.toThrow("Network request failed");
  expect((await request("https://server.test/api/lists")).status).toBe(503);
  expect((await request("https://server.test/api/lists")).status).toBe(401);
  expect((await request("https://server.test/api/lists")).status).toBe(426);
  expect((await request("https://server.test/api/lists")).status).toBe(426);
  expect(gate.updateRequired()).toBe(false);
});

test("lets sign-out and account deletion through after an update is required, with the header", async () => {
  const server = answering(updateRequired(), new Response("{}"), new Response("{}"));
  const gate = appVersionGate("5.0.0", {
    open: ["/api/auth/sign-out", "/api/devices/*"],
    send: server.send,
  });
  expect(await settles(gate.fetch("https://server.test/api/lists"))).toBe(false);
  expect(gate.updateRequired()).toBe(true);
  expect((await gate.fetch("https://server.test/api/auth/sign-out", { method: "POST" })).ok).toBe(
    true,
  );
  expect(
    (await gate.fetch(new Request("https://server.test/api/devices/phone-1", { method: "DELETE" })))
      .ok,
  ).toBe(true);
  expect(server.sent[1]?.get("app-version")).toBe("5.0.0");
  expect(await settles(gate.fetch("https://server.test/api/auth/sign-outside"))).toBe(false);
  expect(await settles(gate.fetch("https://server.test/api/devices"))).toBe(false);
  expect(server.sent).toHaveLength(3);
});
