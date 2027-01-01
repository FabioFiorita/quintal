import { sandboxPassword } from "@quintal/api/sandbox/address";
import {
  computerAccountSchema,
  keptReviewsSchema,
  mediaTicketSchema,
  topicDetailSchema,
  topicPartsSchema,
  topicsSchema,
} from "@porcelain/contracts";
import { jwtVerify } from "jose";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { testPeople, type Call } from "../testing-people.ts";
import { expectRefusal } from "../testing-refusal.ts";
import { at, headSha, testReviews } from "../testing-reviews.ts";
import { pretendCloudflare, testApp } from "../testing.ts";

const origin = "https://porcelain.test";
const computerOff = () => Promise.reject(new Error("Nobody answers."));
let answerAtHome: (request: Request) => Promise<Response> = computerOff;

let server: Awaited<ReturnType<typeof testApp>>;
beforeAll(async () => {
  server = await testApp(origin, pretendCloudflare().hosting, (address, init) =>
    answerAtHome(new Request(address, init)),
  );
});
afterAll(() => server.dispose());
beforeEach(async () => {
  await server.reset();
  answerAtHome = computerOff;
});

const { signUp, call, link } = testPeople(
  origin,
  (...asked) => server.fetch(...asked),
  (email) => server.confirmEmail(email),
);

const { linkMachine, keepReview } = testReviews(link);

const clip = { path: "clip.mp4", posterPath: "clip.jpg" };
const evidence = (topicId: string, id: string) => ({
  part: "evidence" as const,
  id,
  position: 0,
  record: { id, topicId, kind: "video", title: `Oven ${id}`, sortOrder: 0, after: clip },
});

const keepFile = (secret: string, topicId: string, name: string, body: string, size?: string) =>
  server.fetch(`${origin}/api/computer/topics/${topicId}/files?name=${encodeURIComponent(name)}`, {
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

test("a computer that is linked again finds its reviews, and the person reads them meanwhile", async () => {
  const ana = await signUp("ana@example.com");
  const first = await linkMachine(ana);
  const { project, topic, review } = await keepReview(first);
  const [gone, stays] = [evidence(topic.id, "one"), evidence(topic.id, "two")];
  await first.computer("PUT", "/computer/topics", { ...review, saved: [gone, stays] });
  const moved = { ...topic, version: 2 };
  const { part, id } = gone;
  await first.computer("PUT", "/computer/topics", {
    ...review,
    topic: moved,
    removed: [{ part, id }],
  });
  expect(await (await ana("GET", "/news")).json()).toMatchObject({
    projects: [{ projectId: project.id }],
    topics: [{ topicId: topic.id, version: 2, headSha }],
  });
  expect((await ana("DELETE", `/computers/${first.computerId}`)).status).toBe(204);

  const { topics } = topicsSchema.parse(await (await ana("GET", "/topics")).json());
  expect(topics).toMatchObject([{ title: topic.title, status: "approved", alerts: 1 }]);
  const read = await ana("GET", `/topics/${topic.id}`);
  const detail = topicDetailSchema.parse(await read.json());
  expect(detail).toMatchObject({ project, evidence: [{ id: "two" }] });

  const again = await linkMachine(ana, first.machineId);
  const kept = await again.computer("GET", "/computer/reviews");
  expect(keptReviewsSchema.parse(await kept.json())).toMatchObject({
    projects: [project],
    topics: [moved],
  });
  const parts = await again.computer("GET", `/computer/topics/${topic.id}/parts`);
  expect(topicPartsSchema.parse(await parts.json())).toMatchObject({ parts: [stays] });
});

test("another account or computer can't read, change or delete a review", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const workshop = await linkMachine(ana);
  const { project, topic, review } = await keepReview(workshop);
  for (const other of [await linkMachine(bia), await linkMachine(ana)]) {
    const { computer, secret } = other;
    const own = `/computer/topics/${topic.id}`;
    await expectRefusal(computer("PUT", "/computer/projects", project), 404, "not_found");
    await expectRefusal(computer("PUT", "/computer/topics", review), 404, "not_found");
    await expectRefusal(computer("GET", `${own}/parts`), 404, "not_found");
    await expectRefusal(computer("DELETE", own), 404, "not_found");
    await expectRefusal(computer("DELETE", `/computer/projects/${project.id}`), 404, "not_found");
    await expectRefusal(keepFile(secret, topic.id, "clip.mp4", "0"), 404, "not_found");
    const { project: theirs } = await keepReview(other);
    const taken = { ...review, topic: { ...topic, projectId: theirs.id } };
    await expectRefusal(computer("PUT", "/computer/topics", taken), 404, "not_found");
  }
  const reading = [
    ["GET", ""],
    ["DELETE", ""],
    ["GET", "/changes"],
    ["POST", "/media-ticket"],
  ] as const;
  for (const [method, path] of reading) {
    const whole = `/topics/${topic.id}${path}`;
    await expectRefusal(bia(method, whole), 404, "not_found");
    await expectRefusal(call({})(method, whole), 401, "not_signed_in");
  }
  await expectRefusal(
    ana("DELETE", `/topics/${topic.id}`, undefined, "https://evil.example.com"),
    401,
    "not_signed_in",
  );
  const { topics } = topicsSchema.parse(await (await bia("GET", "/topics")).json());
  expect(topics.map(({ id }) => id)).not.toContain(topic.id);
});

test("files play by ticket until the person signs out, and go with the review", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await linkMachine(ana);
  const { topic, review } = await keepReview(workshop);
  const { computer, secret } = workshop;
  const explainer = {
    part: "explainer",
    id: "explainer",
    position: 0,
    record: {
      kind: "explainer",
      title: "Oven",
      entry: "index.html",
      assetDir: "pages/explainer",
      html: null,
      updatedAt: at,
    },
  };
  await computer("PUT", "/computer/topics", {
    ...review,
    saved: [evidence(topic.id, "one"), explainer],
  });
  expect((await keepFile(secret, topic.id, "clip.mp4", "0123456789")).status).toBe(204);
  await keepFile(secret, topic.id, "pages/explainer/index.html", "<p>Oven</p>");
  const tooLarge = keepFile(secret, topic.id, "long.mp4", "0", String(96 * 1024 * 1024));
  await expectRefusal(tooLarge, 413, "file_too_large");
  await server.db.prepare("update topic_files set size = 2147483647").run();
  await expectRefusal(keepFile(secret, topic.id, "more.mp4", "01"), 409, "storage_full");

  const show = await shownFrom(ana, topic.id);
  const part = await show("evidence/one/media/after", { range: "bytes=4-" });
  expect(part.status).toBe(206);
  expect(part.headers.get("content-range")).toBe("bytes 4-9/10");
  expect(await part.text()).toBe("456789");
  const page = await show("explainer/explainer/index.html");
  expect(page.headers.get("content-security-policy")).toContain("sandbox");
  const old = await page.text();
  expect(old).toMatch(/^<p>Oven<\/p>/);
  expect(old).not.toContain("@layer porcelain");
  const plain = { ...explainer, record: { ...explainer.record, plain: true } };
  await computer("PUT", "/computer/topics", { ...review, saved: [plain] });
  const dressed = await (await show("explainer/explainer/index.html")).text();
  expect(dressed).toMatch(/^<!doctype html>[^]*@layer porcelain[^]*<p>Oven<\/p>$/);
  const names = { names: ["pages/explainer/"] };
  await computer("POST", `/computer/topics/${topic.id}/files/remove`, names);
  await expectRefusal(show("explainer/explainer/index.html"), 404, "not_found");
  expect((await show("evidence/one/media/after")).status).toBe(200);
  const { topic: second } = await keepReview(workshop);
  const elsewhere = await shownFrom(ana, second.id);
  await expectRefusal(elsewhere("evidence/one/media/after"), 404, "not_found");

  await ana("POST", "/auth/sign-out", {});
  await expectRefusal(show("evidence/one/media/after"), 404, "not_found");
  expect((await computer("DELETE", `/computer/topics/${topic.id}`)).status).toBe(204);
  expect(await server.storedFiles()).toEqual([]);
  expect(await server.rowsIn("topic_files")).toBe(0);
  expect(await server.rowsIn("topic_parts")).toBe(0);
});

test("what needs Git or an agent goes to the computer, with a key only the two know", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await linkMachine(ana);
  const { topic } = await keepReview(workshop);
  const labels = `/topics/${topic.id}/labels`;
  await expectRefusal(ana("PUT", labels, { labels: ["bread"] }), 503, "computer_off");

  const own = await workshop.computer("GET", "/computer");
  const { doorKey = "" } = computerAccountSchema.parse(await own.json());
  answerAtHome = async (request) => {
    const knock = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
    const { payload } = await jwtVerify(knock, new TextEncoder().encode(doorKey));
    const body = { aud: payload.aud, asked: request.url, body: await request.json() };
    return new Response(`  ${JSON.stringify({ status: 409, body })}`);
  };
  const answered = await ana("PUT", labels, { labels: ["bread"] });
  expect(answered.status).toBe(409);
  expect(await answered.json()).toEqual({
    aud: workshop.host,
    asked: `https://${workshop.host}/api${labels}`,
    body: { labels: ["bread"] },
  });
  answerAtHome = async () => new Response("<h1>Tunnel error</h1>", { status: 530 });
  await expectRefusal(ana("PUT", labels, { labels: [] }), 503, "computer_off");
});

test("a review of a computer that is gone can be deleted, and the account takes the rest", async () => {
  const ana = await signUp("ana@example.com");
  const workshop = await linkMachine(ana);
  const [{ topic: first }, { topic: second }] = [
    await keepReview(workshop),
    await keepReview(workshop),
  ];
  for (const { id } of [first, second]) await keepFile(workshop.secret, id, "clip.mp4", "01");
  await expectRefusal(ana("DELETE", `/topics/${first.id}`), 503, "computer_off");
  await ana("DELETE", `/computers/${workshop.computerId}`);
  expect((await ana("DELETE", `/topics/${first.id}`)).status).toBe(204);
  expect(await server.storedFiles()).toEqual([expect.stringContaining(second.id)]);
  expect((await ana("POST", "/auth/delete-user", { password: sandboxPassword })).status).toBe(200);
  expect(await server.storedFiles()).toEqual([]);
  expect(await server.rowsIn("topics")).toBe(0);
});

test("a project goes with its reviews and their files, and nothing else does", async () => {
  const [ana, bia] = [await signUp("ana@example.com"), await signUp("bia@example.com")];
  const workshop = await linkMachine(ana);
  const [first, second, third] = [
    await keepReview(workshop),
    await keepReview(workshop),
    await keepReview(workshop),
  ];
  for (const { topic } of [first, second, third]) {
    await keepFile(workshop.secret, topic.id, "clip.mp4", "01");
  }
  const left = async () => {
    const { topics } = topicsSchema.parse(await (await ana("GET", "/topics")).json());
    return topics.map(({ id }) => id);
  };
  await bia("DELETE", `/projects/${first.project.id}`);
  await expectRefusal(ana("DELETE", `/projects/${first.project.id}`), 503, "computer_off");
  expect(await left()).toHaveLength(3);
  const own = `/computer/projects/${first.project.id}`;
  expect((await workshop.computer("DELETE", own)).status).toBe(204);
  await ana("DELETE", `/computers/${workshop.computerId}`);
  expect((await ana("DELETE", `/projects/${second.project.id}`)).status).toBe(204);
  expect(await left()).toEqual([third.topic.id]);
  expect(await server.storedFiles()).toEqual([expect.stringContaining(third.topic.id)]);
  expect(await server.rowsIn("projects")).toBe(1);
});

test("the person's choices about old reviews reach the computer", async () => {
  const ana = await signUp("ana@example.com");
  const { computer } = await linkMachine(ana);
  const chosen = { archiveAfterDays: 30, deleteAfterDays: 90 };
  expect(await (await ana("PUT", "/settings", chosen)).json()).toEqual(chosen);
  expect(await (await computer("GET", "/computer")).json()).toMatchObject({ settings: chosen });
});
