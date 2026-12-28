import { expect, test } from "vitest";
import { testDaemon } from "../testing.ts";

test("only the token opens the daemon, and only health answers without it", async () => {
  const { send, call } = testDaemon();
  expect((await send("GET", "/health")).status).toBe(200);
  const strangers: Record<string, string>[] = [
    {},
    { authorization: "Bearer wrong" },
    { cookie: "porcelain_session=1.a" },
  ];
  for (const headers of strangers) {
    for (const path of ["/projects", "/topics", "/events", "/nothing-here"]) {
      const refused = await send("GET", path, { headers });
      expect(refused.status, path).toBe(401);
      expect(await refused.json()).toEqual({ error: "not_connected" });
    }
  }
  expect((await send("GET", "/projects?token=a-test-token")).status).toBe(401);
  expect((await call("GET", "/projects")).status).toBe(200);
});

test("the token buys a session cookie that reads, but changes nothing from another page", async () => {
  const { send, call } = testDaemon();
  expect((await send("POST", "/session")).status).toBe(401);
  const opened = await call("POST", "/session");
  const written = opened.headers.get("set-cookie") ?? "";
  expect(written).toMatch(/HttpOnly/);
  expect(written).toMatch(/SameSite=Lax/);
  expect(written).not.toContain("a-test-token");

  const cookie = written.split(";")[0] ?? "";
  expect((await send("GET", "/projects", { headers: { cookie } })).status).toBe(200);
  const change = (origin: string) =>
    send("DELETE", "/session", { headers: { cookie, host: "daemon.test", origin } });
  expect((await change("http://elsewhere.test")).status).toBe(401);
  expect((await change("http://daemon.test")).status).toBe(204);
  expect((await send("POST", "/session", { headers: { cookie } })).status).toBe(401);
});

test("answers the desktop app and local pages across origins, and no other site", async () => {
  const { send } = testDaemon();
  const allowed = async (origin: string) =>
    (await send("OPTIONS", "/projects", { headers: { origin } })).headers.get(
      "access-control-allow-origin",
    );
  for (const origin of ["porcelain-v2://app", "http://localhost:5173", "http://127.0.0.1:4920"]) {
    expect(await allowed(origin)).toBe(origin);
  }
  const refused = await send("GET", "/projects", { headers: { origin: "porcelain-v2://app" } });
  expect(refused.status).toBe(401);
  expect(refused.headers.get("access-control-allow-origin")).toBe("porcelain-v2://app");
  for (const origin of ["https://example.com", "http://localhost.example.com", "null"]) {
    expect(await allowed(origin)).toBeNull();
  }
});
