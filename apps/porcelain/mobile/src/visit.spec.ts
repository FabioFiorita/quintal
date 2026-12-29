import { expect, test } from "vitest";
import { throughTheDoor } from "./visit.ts";

const address = "https://porcelain-made-up.example.com";

function computer() {
  const door = { visits: 0, open: true, isOn: true, asked: 0 };
  const fetch = async (to: RequestInfo | URL, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (!door.isOn) return new Response("error code: 1033", { status: 530 });
    if (headers.get("origin") !== address || init.credentials !== "omit") {
      return Response.json({ error: "not_connected" }, { status: 401 });
    }
    if (to === `${address}/api/visit`) {
      door.visits += 1;
      door.open = true;
      expect(init.body).toBe(JSON.stringify({ code: `code-${door.asked}` }));
      const cookie = `__Host-porcelain_visit=v${door.visits}; Path=/; Secure; HttpOnly`;
      return new Response(null, { status: 204, headers: { "set-cookie": cookie } });
    }
    const passes = door.open && headers.get("cookie") === `__Host-porcelain_visit=v${door.visits}`;
    return passes
      ? Response.json({ said: init.body })
      : Response.json({ error: "not_connected" }, { status: 401 });
  };
  const askToOpen = async () => {
    door.asked += 1;
    return `${address}/#code=code-${door.asked}`;
  };
  return { door, visit: throughTheDoor({ address, fetch, askToOpen }) };
}

test("one visit serves every request, and an ended one is renewed without a word", async () => {
  const { door, visit } = computer();
  const both = await Promise.all([visit(`${address}/api/a`), visit(`${address}/api/b`)]);
  expect(both.map(({ status }) => status)).toEqual([200, 200]);
  expect(door.visits).toBe(1);
  door.open = false;
  const said = await visit(`${address}/api/c`, { method: "POST", body: "hello" });
  expect(await said.json()).toEqual({ said: "hello" });
  expect(door.visits).toBe(2);
});

test("a computer that is off reads like no connection, and opens once it is back", async () => {
  const { door, visit } = computer();
  door.isOn = false;
  await expect(visit(`${address}/api/a`)).rejects.toThrow(TypeError);
  door.isOn = true;
  expect((await visit(`${address}/api/a`)).status).toBe(200);
});
