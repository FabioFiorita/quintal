import { URL } from "node:url";
import {
  claimedLinkSchema,
  linkStartedSchema,
  openedComputerSchema,
  visitSchema,
  type CloudErrorCode,
} from "@porcelain/contracts";
import { afterAll, beforeAll, beforeEach, expect, onTestFinished, test, vi } from "vitest";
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

const json = { "content-type": "application/json" };
const password = "correct horse battery";
type Call = (method: string, path: string, body?: unknown, from?: string) => Promise<Response>;

const call = (headers: Record<string, string>): Call => {
  return async (method, path, body, from = origin) =>
    server.fetch(`${origin}/api${path}`, {
      method,
      headers: { ...json, origin: from, ...headers },
      body: body === undefined ? null : JSON.stringify(body),
    });
};

async function enterAccount(path: "sign-up" | "sign-in", email: string) {
  const answered = await call({})("POST", `/auth/${path}/email`, { email, password, name: "" });
  expect(answered.status).toBe(200);
  const cookie = answered.headers.getSetCookie().map((written) => written.split(";")[0]);
  return call({ cookie: cookie.join("; ") });
}

const signUp = (email: string) => enterAccount("sign-up", email);
const withSecret = (secret: string) => call({ authorization: `Bearer ${secret}` });

async function ask(name = "Workshop") {
  const started = await call({})("POST", "/links", { name });
  const { code, secret } = linkStartedSchema.parse(await started.json());
  return { code, collect: () => withSecret(secret)("POST", "/links/collect") };
}

async function collected(answered: Promise<Response>) {
  const link = claimedLinkSchema.parse(await (await answered).json());
  if (link.status !== "linked") throw new Error("The link is still waiting.");
  return link;
}

async function open(person: Call, computerId: string) {
  const opened = await person("POST", `/computers/${computerId}/visits`);
  const { address } = openedComputerSchema.parse(await opened.json());
  return { address, code: new URL(address).hash.replace("#code=", "") };
}

async function link(person: Call, name?: string) {
  const { code, collect } = await ask(name);
  expect((await person("POST", `/links/${code}/approve`)).status).toBe(204);
  const linked = await collected(collect());
  return { ...linked, computer: withSecret(linked.secret) };
}

async function enter(
  person: Call,
  { computerId, computer }: { computerId: string; computer: Call },
) {
  const { address, code } = await open(person, computerId);
  const entered = await computer("POST", "/computer/visits", { code });
  const { visitId } = visitSchema.parse(await entered.json());
  return { address, code, visitId, check: () => computer("GET", `/computer/visits/${visitId}`) };
}

async function expectRefusal(answered: Promise<Response>, status: number, error: CloudErrorCode) {
  const refused = await answered;
  expect(refused.status).toBe(status);
  expect(await refused.json()).toEqual({ error });
}

test("a computer is linked, opened and removed", async () => {
  const ana = await signUp("ana@example.com");
  const { code, collect } = await ask();
  expect(await (await collect()).json()).toEqual({ status: "waiting" });
  expect(await (await ana("GET", `/links/${code}`)).json()).toMatchObject({ name: "Workshop" });
  await ana("POST", `/links/${code}/approve`);
  const linked = await collected(collect());
  expect(linked).toMatchObject({ status: "linked", email: "ana@example.com" });
  expect(linked.host).toMatch(/^porcelain-[a-z2-7]{26}\.example\.com$/);

  const listed = { id: linked.computerId, name: "Workshop", linkedAt: expect.any(String) };
  expect(await (await ana("GET", "/computers")).json()).toEqual({
    computers: [{ ...listed, online: false }],
  });
  online.add(`tunnel-${linked.computerId}`);
  expect(await (await ana("GET", "/computers")).json()).toMatchObject({
    computers: [{ online: false }],
  });
  await server.db.prepare("update computers set linked_at = '2026-01-01T00:00:00.000Z'").run();
  expect(await (await ana("GET", "/computers")).json()).toEqual({
    computers: [{ ...listed, online: true }],
  });

  const computer = withSecret(linked.secret);
  const visit = await enter(ana, { computerId: linked.computerId, computer });
  expect(visit.address).toBe(`https://${linked.host}/#code=${visit.code}`);
  expect((await visit.check()).status).toBe(204);

  expect((await ana("DELETE", `/computers/${linked.computerId}`)).status).toBe(204);
  await expectRefusal(visit.check(), 401, "not_linked");
  await expectRefusal(computer("GET", "/computer"), 401, "not_linked");
  expect(tunnels.size).toBe(0);
  expect(await server.rowsIn("visits")).toBe(0);
});

test("nothing of an account answers without its sign-in", async () => {
  const ana = await signUp("ana@example.com");
  const { computerId, secret } = await link(ana);
  const { code } = await ask();
  for (const stranger of [call({}), withSecret(secret), call({ cookie: "session=made-up" })]) {
    await expectRefusal(stranger("GET", "/computers"), 401, "not_signed_in");
    await expectRefusal(stranger("DELETE", `/computers/${computerId}`), 401, "not_signed_in");
    await expectRefusal(stranger("POST", `/computers/${computerId}/visits`), 401, "not_signed_in");
    await expectRefusal(stranger("GET", `/links/${code}`), 401, "not_signed_in");
    await expectRefusal(stranger("POST", `/links/${code}/approve`), 401, "not_signed_in");
  }
});

test("another site can't change anything with the person's cookie", async () => {
  const ana = await signUp("ana@example.com");
  const { computerId } = await link(ana);
  const { code } = await ask();
  for (const path of [`/links/${code}/approve`, `/computers/${computerId}/visits`]) {
    const refused = ana("POST", path, undefined, "https://porcelain-other.example.com");
    await expectRefusal(refused, 401, "not_signed_in");
  }
  const refused = ana("DELETE", `/computers/${computerId}`, undefined, "https://evil.example.com");
  await expectRefusal(refused, 401, "not_signed_in");
});

test("an account can't see, open or remove another's computer", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const { computerId } = await link(ana);
  expect(await (await bia("GET", "/computers")).json()).toEqual({ computers: [] });
  await expectRefusal(bia("POST", `/computers/${computerId}/visits`), 404, "not_found");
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

test("a link is approved once and collected once", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const { code, collect } = await ask();
  await ana("POST", `/links/${code}/approve`);
  await expectRefusal(bia("POST", `/links/${code}/approve`), 404, "not_found");
  expect(await (await collect()).json()).toMatchObject({ email: "ana@example.com" });
  await expectRefusal(collect(), 404, "not_found");
  await expectRefusal(withSecret(code)("POST", "/links/collect"), 404, "not_found");
});

test("a visit's code works once, and only on the computer it was made for", async () => {
  const ana = await signUp("ana@example.com");
  const [workshop, attic] = [await link(ana), await link(ana, "Attic")];
  const visit = await enter(ana, workshop);
  const { code } = visit;
  await expectRefusal(workshop.computer("POST", "/computer/visits", { code }), 404, "not_found");
  const other = attic.computer("GET", `/computer/visits/${visit.visitId}`);
  await expectRefusal(other, 404, "not_found");

  const { code: unused } = await open(ana, workshop.computerId);
  const stolen = attic.computer("POST", "/computer/visits", { code: unused });
  await expectRefusal(stolen, 404, "not_found");
});

test("signing out ends that browser's visit and leaves the others", async () => {
  const ana = await signUp("ana@example.com");
  const phone = await enterAccount("sign-in", "ana@example.com");
  const workshop = await link(ana);
  const [here, onPhone] = [await enter(ana, workshop), await enter(phone, workshop)];
  await ana("POST", "/auth/sign-out", {});
  await expectRefusal(here.check(), 404, "not_found");
  expect((await onPhone.check()).status).toBe(204);
});

test("a computer that Cloudflare can't remove yet is already closed", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await link(ana);
  const visit = await enter(ana, workshop);
  cloudflare.isDown = true;
  const remove = () => ana("DELETE", `/computers/${workshop.computerId}`);
  await expectRefusal(remove(), 503, "tunnel_failed");
  await expectRefusal(visit.check(), 401, "not_linked");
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
  expect((await ana("POST", "/auth/delete-user", { password })).status).toBe(200);
  expect(tunnels.size).toBe(0);
  expect(await server.rowsIn("computers")).toBe(0);
});

const [clip, key] = ["c".repeat(64), "d".repeat(64)];

const keepClip = (secret: string, type = "video/mp4") =>
  server.fetch(`${origin}/api/computer/clips/${clip}`, {
    method: "PUT",
    headers: { authorization: `Bearer ${secret}`, "content-type": type, "clip-key": key },
    body: "0123456789",
  });

const playClip = (visit: string, headers: Record<string, string> = {}) =>
  server.fetch(`${origin}/api/clips/${clip}?${new URLSearchParams({ visit, key })}`, { headers });

test("a video plays for a day, only for an open visit of the computer that sent it", async () => {
  const ana = await signUp("ana@example.com");
  const bia = await signUp("bia@example.com");
  const [workshop, other] = [await link(ana), await link(bia)];
  const { visitId } = await enter(ana, workshop);
  const { visitId: stranger } = await enter(bia, other);
  expect((await keepClip(workshop.secret)).status).toBe(204);

  const whole = await playClip(visitId);
  expect(whole.status).toBe(200);
  expect(whole.headers.get("content-type")).toBe("video/mp4");
  expect(whole.headers.get("cache-control")).toContain("no-store");
  expect(await whole.text()).toBe("0123456789");
  for (const [range, contentRange, text] of [
    ["bytes=0-1", "bytes 0-1/10", "01"],
    ["bytes=4-", "bytes 4-9/10", "456789"],
    ["bytes=-3", "bytes 7-9/10", "789"],
  ] as const) {
    const part = await playClip(visitId, { range });
    expect(part.status, range).toBe(206);
    expect(part.headers.get("content-range"), range).toBe(contentRange);
    expect(await part.text(), range).toBe(text);
  }

  await expectRefusal(playClip(stranger), 404, "not_found");
  vi.useFakeTimers({ toFake: ["Date"], now: vi.getRealSystemTime() + 25 * 60 * 60 * 1000 });
  onTestFinished(() => void vi.useRealTimers());
  await expectRefusal(playClip(visitId), 404, "not_found");
  vi.useRealTimers();
  expect((await playClip(visitId)).status).toBe(200);
  await ana("POST", "/auth/sign-out", {});
  await expectRefusal(playClip(visitId), 404, "not_found");
});

test("only a linked computer keeps a video, and nothing but a video", async () => {
  const { secret } = await link(await signUp("ana@example.com"));
  await expectRefusal(keepClip("s".repeat(43)), 401, "not_linked");
  await expectRefusal(keepClip(secret, "text/html"), 400, "invalid_input");
});

test("the database holds no secret, code or tunnel token", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await link(ana);
  const visit = await enter(ana, workshop);
  const waiting = await ask();
  const tables = ["computers", "computer_links", "visits"];
  const rows = await Promise.all(
    tables.map((table) => server.db.prepare(`select * from ${table}`).all()),
  );
  const held = JSON.stringify(rows);
  for (const secret of [workshop.secret, workshop.tunnelToken, visit.code, waiting.code]) {
    expect(held).not.toContain(secret);
  }
});
