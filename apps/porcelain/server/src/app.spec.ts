import { sandboxPassword } from "@quintal/api/sandbox/address";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { testPeople } from "../testing-people.ts";
import { expectRefusal } from "../testing-refusal.ts";
import { pretendCloudflare, testApp } from "../testing.ts";

const origin = "https://porcelain.test";
const { cloudflare, hosting, online, tunnels } = pretendCloudflare();

let server: Awaited<ReturnType<typeof testApp>>;
beforeAll(async () => {
  server = await testApp(origin, hosting);
});
afterAll(() => server.dispose());
beforeEach(async () => {
  await server.reset();
  tunnels.clear();
  online.clear();
  cloudflare.isDown = false;
});

const { call, signUp, startAccount, withSecret, ask, collected, link } = testPeople(
  origin,
  (...asked) => server.fetch(...asked),
  (email) => server.confirmEmail(email),
);

test("a computer is linked, comes online and is removed", async () => {
  const ana = await signUp("ana@example.com");
  const { code, collect } = await ask();
  expect(await (await collect()).json()).toEqual({ status: "waiting" });
  expect(await (await ana("GET", `/links/${code}`)).json()).toMatchObject({ name: "Workshop" });
  await ana("POST", `/links/${code}/approve`);
  const linked = await collected(collect());
  expect(linked).toMatchObject({ status: "linked", email: "ana@example.com" });
  expect(linked.host).toMatch(/^porcelain-[a-z2-7]{26}\.example\.com$/);

  const listed = {
    id: linked.computerId,
    machineId: null,
    name: "Workshop",
    linkedAt: expect.any(String),
  };
  expect(await (await ana("GET", "/computers")).json()).toEqual({
    computers: [{ ...listed, online: false }],
  });
  online.add(`tunnel-${linked.computerId}`);
  expect(await (await ana("GET", "/computers")).json()).toEqual({
    computers: [{ ...listed, online: true }],
  });

  const computer = withSecret(linked.secret);
  expect((await computer("GET", "/computer")).status).toBe(200);
  expect((await ana("DELETE", `/computers/${linked.computerId}`)).status).toBe(204);
  await expectRefusal(computer("GET", "/computer"), 401, "not_linked");
  expect(tunnels.size).toBe(0);
});

test("nothing of an account answers without its sign-in", async () => {
  const ana = await signUp("ana@example.com");
  const { computerId, secret } = await link(ana);
  const { code } = await ask();
  for (const stranger of [call({}), withSecret(secret), call({ cookie: "session=made-up" })]) {
    await expectRefusal(stranger("GET", "/computers"), 401, "not_signed_in");
    await expectRefusal(stranger("DELETE", `/computers/${computerId}`), 401, "not_signed_in");
    await expectRefusal(stranger("GET", `/links/${code}`), 401, "not_signed_in");
    await expectRefusal(stranger("POST", `/links/${code}/approve`), 401, "not_signed_in");
  }
});

test("another site can't change anything with the person's cookie", async () => {
  const ana = await signUp("ana@example.com");
  const { computerId } = await link(ana);
  const { code } = await ask();
  const evil = "https://evil.example.com";
  for (const [method, path] of [
    ["POST", `/links/${code}/approve`],
    ["DELETE", `/computers/${computerId}`],
  ] as const) {
    await expectRefusal(ana(method, path, undefined, evil), 401, "not_signed_in");
  }
});

test("the phone changes things with its key, and says no site", async () => {
  const { computerId } = await link(await signUp("ana@example.com"));
  const signedIn = await server.fetch(`${origin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email: "ana@example.com", password: sandboxPassword }),
  });
  const key = signedIn.headers.get("set-auth-token");
  const removed = await server.fetch(`${origin}/api/computers/${computerId}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${key}` },
  });
  expect(removed.status).toBe(204);
});

test("an account can't see or remove another's computer", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const { computerId } = await link(ana);
  expect(await (await bia("GET", "/computers")).json()).toEqual({ computers: [] });
  await expectRefusal(bia("DELETE", `/computers/${computerId}`), 404, "not_found");
  expect(tunnels.size).toBe(1);
});

test("only the accounts on the list can link a computer", async () => {
  const stranger = await signUp("stranger@example.com");
  const { code, collect } = await ask();
  await expectRefusal(stranger("POST", `/links/${code}/approve`), 403, "linking_closed");
  expect(await (await collect()).json()).toEqual({ status: "waiting" });
  expect(tunnels.size).toBe(0);
});

test("an account links a computer once its email is confirmed", async () => {
  const ana = await startAccount("ana@example.com");
  const { code } = await ask();
  const approve = () => ana("POST", `/links/${code}/approve`);
  await expectRefusal(approve(), 403, "linking_closed");
  await server.confirmEmail("ana@example.com");
  expect((await approve()).status).toBe(204);
});

test("a link is approved once and collected once", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const { code, collect } = await ask();
  await ana("POST", `/links/${code}/approve`);
  await expectRefusal(bia("POST", `/links/${code}/approve`), 404, "not_found");
  expect(await (await collect()).json()).toMatchObject({ email: "ana@example.com" });
  await expectRefusal(collect(), 404, "not_found");
  await expectRefusal(withSecret(code)("POST", "/links/collect"), 404, "not_found");
});

test("a computer that Cloudflare can't remove yet is already closed", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await link(ana);
  cloudflare.isDown = true;
  const remove = () => ana("DELETE", `/computers/${workshop.computerId}`);
  await expectRefusal(remove(), 503, "tunnel_failed");
  await expectRefusal(workshop.computer("GET", "/computer"), 401, "not_linked");
  cloudflare.isDown = false;
  expect((await remove()).status).toBe(204);
  expect(tunnels.size).toBe(0);
});

test("an approval that Cloudflare fails can be tried again", async () => {
  const ana = await signUp("ana@example.com");
  const { code, collect } = await ask();
  cloudflare.isDown = true;
  await expectRefusal(ana("POST", `/links/${code}/approve`), 503, "tunnel_failed");
  cloudflare.isDown = false;
  expect((await ana("POST", `/links/${code}/approve`)).status).toBe(204);
  expect(await (await collect()).json()).toMatchObject({ status: "linked" });
});

test("the computer unlinks itself, and deleting the account closes its tunnels", async () => {
  const ana = await signUp("ana@example.com");
  const [workshop] = [await link(ana), await link(ana, "Attic")];
  expect((await workshop.computer("DELETE", "/computer")).status).toBe(204);
  expect(tunnels.size).toBe(1);
  expect((await ana("POST", "/auth/delete-user", { password: sandboxPassword })).status).toBe(200);
  expect(tunnels.size).toBe(0);
  expect(await server.rowsIn("computers")).toBe(0);
});

test("the database holds no secret, code or tunnel token", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await link(ana);
  const waiting = await ask();
  const tables = ["computers", "computer_links"];
  const rows = await Promise.all(
    tables.map((table) => server.db.prepare(`select * from ${table}`).all()),
  );
  const held = JSON.stringify(rows);
  for (const secret of [workshop.secret, workshop.tunnelToken, waiting.code]) {
    expect(held).not.toContain(secret);
  }
});
