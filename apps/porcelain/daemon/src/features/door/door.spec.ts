import { join } from "node:path";
import type { Clip } from "../account/cloud.ts";
import { mediaTicketSchema } from "@porcelain/contracts";
import { beforeEach, expect, test } from "vitest";
import { signPass } from "../../access/secrets.ts";
import { DaemonError } from "../../errors.ts";
import { noAccount, testDaemon, testRepository } from "../../testing.ts";
import { createDoor, reachable } from "./routes.ts";

const host = "porcelain-made-up.example.com";
const home = `https://${host}`;
const code = "c".repeat(43);
const visitId = "5b0c1e0a-7a55-4c0e-9d0e-0a4f3a1c2b3d";
const computerId = "0f7e8d3c-1b2a-4c5d-8e9f-a0b1c2d3e4f5";
const secret = "s".repeat(43);
const link = {
  computerId,
  secret,
  host,
  tunnelToken: "tunnel",
  email: "ana@example.com",
  origin: "https://account.example.com",
};

const cloud = { open: new Set<string>(), isDown: false, asked: 0, kept: [] as Clip[] };
beforeEach(() => {
  cloud.open.clear();
  cloud.isDown = false;
  cloud.asked = 0;
  cloud.kept = [];
});

function away() {
  const daemon = testDaemon({
    account: {
      ...noAccount,
      async enter(given) {
        if (given !== code) throw new DaemonError("not_connected");
        cloud.open.add(visitId);
        return { visitId };
      },
      async isVisitOpen(id) {
        cloud.asked += 1;
        if (cloud.isDown) throw new DaemonError("account_unreachable");
        return cloud.open.has(id);
      },
      async keepClip(clip) {
        if (cloud.isDown) throw new DaemonError("account_unreachable");
        cloud.kept.push(clip);
      },
    },
  });
  const { app, context } = daemon;
  const door = createDoor();
  const doorway = {
    daemon: context,
    link,
    inside: (request: Request) => app.fetch(request, context),
    page: async () =>
      new Response("<!doctype html><html><head></head></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    beat: 20,
  };
  const knock = async (
    path: string,
    init: Omit<RequestInit, "headers"> & { headers?: Record<string, string> } = {},
  ) =>
    door.request(
      `http://${host}${path}`,
      { ...init, headers: { host, "x-forwarded-proto": "https", ...init.headers } },
      doorway,
    );
  async function enter() {
    const answered = await knock("/api/visit", {
      method: "POST",
      headers: { origin: home, "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    expect(answered.status).toBe(204);
    const written = answered.headers.get("set-cookie") ?? "";
    return { written, cookie: written.split(";")[0] ?? "" };
  }
  return { ...daemon, knock, enter };
}

const refusal = { error: "not_connected" };

test("nobody passes without a visit, not even with the daemon's own token or session", async () => {
  const { knock, call, context } = away();
  const session = (await call("POST", "/session")).headers.get("set-cookie")?.split(";")[0] ?? "";
  const later = "2030-01-01T00:00:00.000Z";
  const forged = `__Host-porcelain_visit=${visitId}.${signPass("another token", `visit ${visitId}`, later)}`;
  const moved = `__Host-porcelain_visit=other.${signPass(context.token, `visit ${visitId}`, later)}`;
  cloud.open.add(visitId);
  for (const headers of [
    {},
    { authorization: `Bearer ${context.token}` },
    { cookie: session },
    { cookie: forged },
    { cookie: moved },
  ] as Record<string, string>[]) {
    for (const path of ["/api/topics", "/api/events", "/api/health", "/api/nothing"]) {
      const refused = await knock(path, { headers });
      expect(refused.status, path).toBe(401);
      expect(await refused.json()).toEqual(refusal);
    }
  }
  expect(cloud.asked).toBe(0);
});

test("the code buys a cookie that only this address gets back", async () => {
  const { knock, enter } = away();
  const { written, cookie } = await enter();
  for (const part of ["__Host-", "HttpOnly", "Secure", "SameSite=Strict", "Path=/"]) {
    expect(written).toContain(part);
  }
  expect(written).not.toMatch(/Domain=/i);
  expect(written).not.toContain("a-test-token");
  const answered = await knock("/api/topics", { headers: { cookie } });
  expect(answered.status).toBe(200);
  expect(answered.headers.get("cache-control")).toContain("no-store");
  expect(answered.headers.get("strict-transport-security")).toContain("max-age");
});

test("a visit that the account ended, or that it can't confirm, reads nothing", async () => {
  const { knock, enter } = away();
  const headers = { cookie: (await enter()).cookie };
  cloud.isDown = true;
  expect((await knock("/api/topics", { headers })).status).toBe(503);
  cloud.isDown = false;
  cloud.open.clear();
  expect((await knock("/api/topics", { headers })).status).toBe(401);
});

test("another site can't use the person's visit, even one on the same domain", async () => {
  const { knock, enter } = away();
  const { cookie } = await enter();
  for (const site of ["cross-site", "same-site", "none"]) {
    const refused = await knock("/api/topics", { headers: { cookie, "sec-fetch-site": site } });
    expect(refused.status, site).toBe(401);
  }
  for (const origin of ["https://other.example.com", "null", `http://${host}`]) {
    const headers = { cookie, origin, "content-type": "application/json" };
    const path = `/api/topics/${visitId}/send`;
    expect((await knock(path, { method: "POST", headers, body: "{}" })).status).toBe(401);
    const entering = { method: "POST", headers, body: JSON.stringify({ code }) };
    expect((await knock("/api/visit", entering)).status).toBe(401);
  }
  const unsaid = await knock(`/api/topics/${visitId}/send`, {
    method: "POST",
    headers: { cookie },
  });
  expect(unsaid.status).toBe(401);
  const read = await knock("/api/topics", { headers: { cookie, origin: "https://x.example.com" } });
  expect(read.headers.get("access-control-allow-origin")).toBeNull();
});

test("it answers only for its own name, and only over HTTPS", async () => {
  const { knock } = away();
  expect((await knock("/", { headers: { host: "127.0.0.1:4920" } })).status).toBe(421);
  const plain = await knock("/topics/one?at=2", { headers: { "x-forwarded-proto": "http" } });
  expect(plain.status).toBe(308);
  expect(plain.headers.get("location")).toBe(`${home}/topics/one?at=2`);
});

const onlyHere = [
  "GET /health",
  "POST /session",
  "DELETE /session",
  "GET /account",
  "POST /account",
  "DELETE /account",
  "POST /projects",
  "POST /topics",
  "PUT /topics/:topicId/explainer/:kind",
  "POST /topics/:topicId/claims",
  "DELETE /topics/:topicId/claims/:claimId",
  "POST /topics/:topicId/comments/:commentId/reply",
  "POST /topics/:topicId/questions",
  "DELETE /topics/:topicId/questions/:commentId",
  "POST /topics/:topicId/evidence",
  "DELETE /topics/:topicId/evidence/:evidenceId",
  "POST /topics/:topicId/check",
  "PUT /topics/:topicId/changes/groups",
];
const shownWithATicket = [
  "GET /topics/:topicId/evidence/:evidenceId/media/:side",
  "GET /topics/:topicId/evidence/:evidenceId/media/:side/poster",
  "GET /topics/:topicId/explainer/:kind/:asset{.*}",
];
const inItsOwnWay = ["GET /events", "POST /topics/:topicId/media-ticket"];

test("every route of the daemon is either open to a visit or stays on the computer", async () => {
  const { app, knock, enter } = away();
  const routes = app.routes
    .filter(({ method, path }) => method !== "ALL" && !path.startsWith("/api/tickets/"))
    .map(({ method, path }) => `${method} ${path.slice("/api".length)}`);
  const declared = [...reachable, ...inItsOwnWay, ...shownWithATicket, ...onlyHere];
  expect(new Set(routes)).toEqual(new Set(declared));

  const headers = { cookie: (await enter()).cookie, origin: home };
  const tickets = shownWithATicket.map((route) => route.replace("/", "/tickets/a.b/"));
  for (const route of [...onlyHere, ...shownWithATicket, ...tickets]) {
    const [method = "", path = ""] = route.split(" ");
    const real = path.replace(/:\w+(?:\{.*\})?/g, visitId);
    const refused = await knock(`/api${real}`, { method, headers });
    expect(refused.status, route).toBe(404);
    expect(await refused.json(), route).toEqual({ error: "not_found" });
  }
});

async function expectToGoToTheStorage(watch: () => Promise<Response>) {
  cloud.isDown = false;
  const [first, second] = await Promise.all([watch(), watch()]);
  const [kept, ...again] = cloud.kept;
  expect(again).toEqual([]);
  expect(kept?.type).toBe("video/mp4");
  expect(Buffer.from(kept?.video ?? new ArrayBuffer()).toString()).toBe("0123456789");
  const at = `${link.origin}/api/clips/${kept?.clip}?visit=${visitId}&key=${kept?.key}`;
  for (const video of [first, second, await watch()]) {
    expect(video.status).toBe(302);
    expect(video.headers.get("location")).toBe(at);
    expect(video.headers.get("cache-control")).toContain("no-store");
    expect(await video.text()).toBe("");
  }
  expect(cloud.kept).toHaveLength(1);
}

test("a visit reads and decides, and shows pictures, sounds and pages", async () => {
  const { knock, enter, call, review } = away();
  const { root, write } = testRepository();
  const { id } = await review(root);
  write("../clip.mp4", "0123456789");
  write("../clip.png", "a picture");
  write("../page/index.html", "<h1>Retries</h1>");
  write("../page/voice.mp3", "a voice");
  const path = (name: string) => join(root, "..", name);
  const after = { path: path("clip.mp4"), posterPath: path("clip.png") };
  await call("POST", `/topics/${id}/evidence`, {
    evidence: [{ id: "clip", kind: "video", title: "Clip", after }],
  });
  await call("PUT", `/topics/${id}/explainer/explainer`, {
    htmlPath: path("page/index.html"),
    assetDir: path("page"),
  });

  const headers = { cookie: (await enter()).cookie, origin: home };
  const detail = await knock(`/api/topics/${id}`, { headers });
  expect(await detail.json()).toMatchObject({ topic: { id } });
  const body = JSON.stringify({ scope: "topic", reviewed: true, files: [] });
  const typed = { ...headers, "content-type": "application/json" };
  const reviewed = { method: "PUT", headers: typed, body };
  const inside = await call("PUT", `/topics/${id}/changes/reviewed`, JSON.parse(body));
  const outside = await knock(`/api/topics/${id}/changes/reviewed`, reviewed);
  expect(outside.status).toBe(inside.status);

  const asked = await knock(`/api/topics/${id}/media-ticket`, { method: "POST", headers });
  const ticket = mediaTicketSchema.parse(await asked.json());
  const poster = `${ticket.path}/evidence/clip/media/after/poster`;
  const shown = await knock(poster, { headers: { "sec-fetch-site": "cross-site" } });
  expect(await shown.text()).toBe("a picture");
  expect(shown.headers.get("access-control-allow-origin")).toBe("*");
  const watch = () =>
    knock(`${ticket.path}/evidence/clip/media/after`, { headers: { range: "bytes=2-" } });
  await expectToGoToTheStorage(watch);
  const front = await knock(`${ticket.path}/explainer/explainer/`);
  expect(front.status).toBe(302);
  expect(front.headers.get("location")).toBe("./index.html");
  const page = await knock(`${ticket.path}/explainer/explainer/index.html`);
  expect(page.headers.get("content-security-policy")).toContain("sandbox allow-scripts");
  expect(await page.text()).toContain("<h1>Retries</h1>");
  expect(page.headers.get("content-security-policy")).toContain(`blob: ${link.origin}`);
  const voice = `${ticket.path}/explainer/explainer/voice.mp3`;
  const heard = await knock(voice, { headers: { range: "bytes=2-6" } });
  expect(heard.status).toBe(206);
  expect(await heard.text()).toBe("voice");

  const otherTopic = poster.replace(`/topics/${id}`, `/topics/${visitId}`);
  expect((await knock(otherTopic)).status).toBe(401);
  cloud.open.clear();
  expect((await knock(poster)).status).toBe(401);
});

test("live news stops as soon as the visit ends", async () => {
  const { knock, enter, review } = away();
  const headers = { cookie: (await enter()).cookie };
  const { body } = await knock("/api/events", { headers });
  const reader = body?.pipeThrough(new TextDecoderStream()).getReader();
  expect((await reader?.read())?.value).toContain("connected");
  expect((await reader?.read())?.value).toBe(": still here\n\n");
  cloud.open.clear();
  await review(testRepository().root);
  let rest = "";
  for (let part = await reader?.read(); part?.value; part = await reader?.read())
    rest += part.value;
  expect(rest).not.toContain("updated");
});

test("the page says where to sign in, and nothing about what is on the computer", async () => {
  const { knock } = away();
  const page = await (await knock("/topics/one")).text();
  expect(page).toContain(
    `<meta name="porcelain-door" content="${link.origin}/open/${computerId}" />`,
  );
});
