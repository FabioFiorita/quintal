import { sandboxPassword } from "@quintal/api/sandbox/address";
import {
  computerAccountSchema,
  lendFileSchema,
  mediaTicketSchema,
  newsSchema,
} from "@porcelain/contracts";
import { jwtVerify } from "jose";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { testPeople, type Call } from "../testing-people.ts";
import { expectRefusal } from "../testing-refusal.ts";
import { at, headSha, testReviews } from "../testing-reviews.ts";
import { pretendCloudflare, testApp } from "../testing.ts";

const origin = "https://porcelain.test";
const off = () => Promise.reject(new Error("Nobody answers."));
const atHome = new Map<string, (request: Request) => Promise<Response>>();

let server: Awaited<ReturnType<typeof testApp>>;
beforeAll(async () => {
  server = await testApp(origin, pretendCloudflare().hosting, (address, init) => {
    const request = new Request(address, init);
    return (atHome.get(new URL(request.url).host) ?? off)(request);
  });
});
afterAll(() => server.dispose());
beforeEach(async () => {
  await server.reset();
  await server.forgetFiles();
  atHome.clear();
});

const { signUp, call, link } = testPeople(
  origin,
  (...asked) => server.fetch(...asked),
  (email) => server.confirmEmail(email),
);

const linkWithReview = testReviews(link);

const passedOn = (body: unknown, status = 200) => new Response(JSON.stringify({ status, body }));

const lend = (secret: string, topicId: string, name: string, body: string, size?: string) =>
  server.fetch(`${origin}/api/computer/topics/${topicId}/files?${new URLSearchParams({ name })}`, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": name.endsWith("html") ? "text/html" : "video/mp4",
      "content-length": size ?? String(body.length),
    },
    body,
  });

async function shownFrom(person: Call, topicId: string) {
  const answered = await person("POST", `/topics/${topicId}/media-ticket`);
  const { path } = mediaTicketSchema.parse(await answered.json());
  return (file: string, headers = {}) => server.fetch(`${origin}${path}/${file}`, { headers });
}

const newsOf = async (person: Call) =>
  newsSchema.parse(await (await person("GET", "/news")).json());

const project = ({ machineId, projectId }: { machineId: string; projectId: string }) => ({
  id: projectId,
  name: "bakery",
  repoPath: "/home/ana/bakery",
  defaultBranch: "main",
  machineId,
  createdAt: at,
  updatedAt: at,
});

test("the lists join the computers that are on, and say so when none is", async () => {
  const ana = await signUp("ana@example.com");
  const names = async () => {
    const answered = await ana("GET", "/projects");
    const { projects } = (await answered.json()) as { projects: { name: string }[] };
    return projects.map(({ name }) => name);
  };
  expect(await names()).toEqual([]);
  const [workshop, attic] = [await linkWithReview(ana), await linkWithReview(ana)];
  const { topics } = await newsOf(ana);
  expect(new Set(topics.map(({ topicId }) => topicId))).toEqual(
    new Set([workshop.topicId, attic.topicId]),
  );
  await expectRefusal(ana("GET", "/projects"), 503, "computer_off");

  const has = async (computer: typeof workshop, name: string) =>
    atHome.set(computer.host, async () => passedOn({ projects: [{ ...project(computer), name }] }));
  await has(workshop, "oven");
  expect(await names()).toEqual(["oven"]);
  await has(attic, "bread");
  expect(await names()).toEqual(["bread", "oven"]);
});

test("a computer that is linked again takes the place of its old link", async () => {
  const ana = await signUp("ana@example.com");
  const first = await linkWithReview(ana);
  const again = await linkWithReview(ana, first.machineId);
  expect(await newsOf(ana)).toEqual(again.news);
  expect((await ana("DELETE", `/computers/${again.computerId}`)).status).toBe(204);
  expect(await newsOf(ana)).toEqual({ projects: [], topics: [] });
});

test("another account can't read, change or delete a review", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const { topicId, projectId, host } = await linkWithReview(ana);
  await linkWithReview(bia);
  const asked: string[] = [];
  atHome.set(host, async (request) => {
    asked.push(request.url);
    return passedOn(null, 204);
  });
  const whole = [
    ["GET", `/topics/${topicId}`],
    ["DELETE", `/topics/${topicId}`],
    ["GET", `/topics/${topicId}/changes`],
    ["POST", `/topics/${topicId}/media-ticket`],
    ["DELETE", `/projects/${projectId}`],
  ] as const;
  for (const [method, path] of whole) {
    await expectRefusal(bia(method, path), 404, "not_found");
    await expectRefusal(call({})(method, path), 401, "not_signed_in");
  }
  const elsewhere = ana("DELETE", `/topics/${topicId}`, undefined, "https://evil.example.com");
  await expectRefusal(elsewhere, 401, "not_signed_in");
  expect(asked).toEqual([]);
  expect((await ana("DELETE", `/topics/${topicId}`)).status).toBe(204);
  expect(asked).toEqual([`https://${host}/api/topics/${topicId}`]);
});

test("a file plays by ticket until the person signs out, and only from its own review", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await linkWithReview(ana);
  const { topicId, secret } = workshop;
  expect((await lend(secret, topicId, "clip.mp4", "0123456789")).status).toBe(204);
  await lend(secret, topicId, "folder/css/page.html", "<p>Oven</p>");
  const tooLarge = lend(secret, topicId, "long.mp4", "0", String(96 * 1024 * 1024));
  await expectRefusal(tooLarge, 413, "file_too_large");

  const show = await shownFrom(ana, topicId);
  const part = await show("evidence/clip.mp4", { range: "bytes=4-" });
  expect(part.status).toBe(206);
  expect(part.headers.get("content-range")).toBe("bytes 4-9/10");
  expect(await part.text()).toBe("456789");
  expect(part.headers.get("content-security-policy")).not.toContain("allow-scripts");
  const page = await show("pages/folder/css/page.html");
  expect(page.headers.get("content-security-policy")).toContain("sandbox allow-scripts");
  expect(await page.text()).toBe("<p>Oven</p>");

  const bia = await signUp("bia@example.com");
  const other = await linkWithReview(bia);
  atHome.set(other.host, async () => passedOn({ error: "not_found" }, 404));
  const elsewhere = await shownFrom(bia, other.topicId);
  await expectRefusal(elsewhere("evidence/clip.mp4"), 404, "not_found");

  await ana("POST", "/auth/sign-out", {});
  await expectRefusal(show("evidence/clip.mp4"), 404, "not_found");
});

test("a file whose copy is gone comes from the computer again, if it's on", async () => {
  const ana = await signUp("ana@example.com");
  const { topicId, secret, host } = await linkWithReview(ana);
  const show = await shownFrom(ana, topicId);
  await expectRefusal(show("evidence/clip.mp4"), 503, "computer_off");
  const asked: string[] = [];
  atHome.set(host, async (request) => {
    const { name } = lendFileSchema.parse(await request.json());
    asked.push(`${new URL(request.url).pathname} ${name}`);
    await lend(secret, topicId, name, "0123456789");
    return passedOn(null, 204);
  });
  const part = await show("evidence/clip.mp4", { range: "bytes=0-3" });
  expect([part.status, await part.text()]).toEqual([206, "0123"]);
  expect(await (await show("evidence/clip.mp4")).text()).toBe("0123456789");
  expect(asked).toEqual([`/api/topics/${topicId}/files/lend clip.mp4`]);
});

test("what a review has goes to the computer, with a key only the two know", async () => {
  const ana = await signUp("ana@example.com");
  const { topicId, computer, host } = await linkWithReview(ana);
  const labels = `/topics/${topicId}/labels`;
  await expectRefusal(ana("PUT", labels, { labels: ["bread"] }), 503, "computer_off");

  const own = await computer("GET", "/computer");
  const { doorKey = "" } = computerAccountSchema.parse(await own.json());
  atHome.set(host, async (request) => {
    const knock = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
    const { payload } = await jwtVerify(knock, new TextEncoder().encode(doorKey));
    const body = { aud: payload.aud, asked: request.url, body: await request.json() };
    return new Response(`  ${JSON.stringify({ status: 409, body })}`);
  });
  const answered = await ana("PUT", labels, { labels: ["bread"] });
  expect(answered.status).toBe(409);
  expect(await answered.json()).toEqual({
    aud: host,
    asked: `https://${host}/api${labels}`,
    body: { labels: ["bread"] },
  });
  atHome.set(host, async () => new Response("<h1>Tunnel error</h1>", { status: 530 }));
  await expectRefusal(ana("PUT", labels, { labels: [] }), 503, "computer_off");
});

test("a computer's files go with it, and the account takes the rest", async () => {
  const ana = await signUp("ana@example.com");
  const [workshop, attic] = [await linkWithReview(ana), await linkWithReview(ana)];
  for (const { secret, topicId } of [workshop, attic]) {
    await lend(secret, topicId, "clip.mp4", "01");
  }
  await ana("DELETE", `/computers/${workshop.computerId}`);
  expect(await server.storedFiles()).toEqual([expect.stringContaining(attic.topicId)]);
  await expectRefusal(ana("GET", `/topics/${workshop.topicId}`), 404, "not_found");
  expect((await ana("POST", "/auth/delete-user", { password: sandboxPassword })).status).toBe(200);
  expect(await server.storedFiles()).toEqual([]);
  expect(await server.rowsIn("computers")).toBe(0);
});

test("the person's choices about old reviews reach the computer", async () => {
  const ana = await signUp("ana@example.com");
  const { computer } = await linkWithReview(ana);
  const chosen = { archiveAfterDays: 30, deleteAfterDays: 90 };
  expect(await (await ana("PUT", "/settings", chosen)).json()).toEqual(chosen);
  expect(await (await computer("GET", "/computer")).json()).toMatchObject({ settings: chosen });
});

test("the server keeps only which reviews there are, and their versions", async () => {
  const ana = await signUp("ana@example.com");
  const { tell, topicId, projectId } = await linkWithReview(ana);
  await tell([{ kind: "ready", topicId, title: "Heat the oven sooner" }]);
  const row = await server.db.prepare("select news from computers").first<{ news: string }>();
  expect(JSON.parse(row?.news ?? "")).toEqual({
    projects: [{ projectId, changedAt: at }],
    topics: [{ topicId, version: 1, headSha }],
  });
});
