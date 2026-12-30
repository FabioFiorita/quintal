import { expect, test } from "vitest";
import { testDaemon } from "../testing.ts";

test("only the token opens the daemon, and only health answers without it", async () => {
  const { send, call } = testDaemon();
  expect((await send("GET", "/health")).status).toBe(200);
  for (const headers of [{}, { authorization: "Bearer wrong" }] as Record<string, string>[]) {
    for (const path of ["/account", "/machine", "/projects", "/topics", "/nothing-here"]) {
      const refused = await send("GET", path, { headers });
      expect(refused.status, path).toBe(401);
      expect(await refused.json()).toEqual({ error: "not_connected" });
    }
  }
  expect((await send("GET", "/projects?token=a-test-token")).status).toBe(401);
  expect((await call("GET", "/projects")).status).toBe(200);
});
