import { join } from "node:path";
import {
  commentSchema,
  computersSchema,
  daemonErrorSchema,
  mediaTicketSchema,
  projectSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
} from "@porcelain/contracts";
import { person, startAway } from "@porcelain/server/testing/away";
import { afterAll, afterEach, beforeAll, expect, onTestFinished, test, vi } from "vitest";
import { startDaemon } from "../../start.ts";
import { limitClaim, temporaryFolder, testRepository } from "../../testing.ts";

let away: Awaited<ReturnType<typeof startAway>>;
beforeAll(async () => {
  away = await startAway();
  vi.stubEnv("PORCELAIN_ACCOUNT_URL", away.origin);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await away.stop();
});

const linked = async () => {
  const answered = await away.ana("GET", "/computers");
  return computersSchema.parse(await answered.json()).computers;
};
afterEach(async () => {
  for (const { id } of await linked()) await away.ana("DELETE", `/computers/${id}`);
});

async function start(dataDir: string) {
  const daemon = await startDaemon({ port: "0", dataDir }, { tunnels: away.tunnels });
  onTestFinished(() => daemon.stop());
  const call = async (method: string, path: string, body?: unknown) =>
    fetch(`${daemon.url}/api${path}`, {
      method,
      headers: { authorization: `Bearer ${daemon.token}`, "content-type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
    });
  return { ...daemon, call };
}

async function reviewed() {
  const repository = testRepository();
  const dataDir = temporaryFolder();
  const daemon = await start(dataDir);
  const { call } = daemon;
  const early = await call("GET", "/topics");
  expect(daemonErrorSchema.parse(await early.json())).toEqual({ error: "not_linked" });
  await away.link(daemon);
  const project = await call("POST", "/projects", { repoPath: repository.root, name: dataDir });
  const { id: projectId } = projectSchema.parse(await project.json());
  const saved = await call("POST", "/topics", { projectId, slug: "limit", title: "Limit" });
  const { id } = topicSchema.parse(await saved.json());
  const at = `/topics/${id}`;
  const atHome = async (from = call) =>
    topicDetailSchema.parse(await (await from("GET", at)).json());
  const onServer = async () => topicDetailSchema.parse(await (await away.ana("GET", at)).json());
  return { ...repository, daemon, dataDir, call, id, at, atHome, onServer };
}

test("a review is whole on the server, and on the computer after it starts again", async () => {
  const { write, root, daemon, dataDir, call, at, atHome, onServer } = await reviewed();
  const path = (name: string) => join(root, "..", name);
  write("../clip.mp4", "0123456789");
  write("../clip.png", "a picture");
  write("../page/index.html", "<h1>Retries</h1>");
  write("../page/css/style.css", "h1 { color: red }");
  await call("POST", `${at}/claims`, { claims: [limitClaim] });
  const after = { path: path("clip.mp4"), posterPath: path("clip.png") };
  const clip = { id: "clip", kind: "video", title: "Clip", after };
  expect((await call("POST", `${at}/evidence`, { evidence: [clip] })).status).toBe(200);
  await call("PUT", `${at}/explainer/explainer`, { htmlPath: path("page/index.html") });
  const said = await away.ana("POST", `${at}/comments`, { target: { on: "topic" }, body: "Why?" });
  const { id: commentId } = commentSchema.parse(await said.json());

  const before = await onServer();
  expect(before).toMatchObject({
    claims: [{ id: "limit" }],
    comments: [{ id: commentId }],
    evidence: [{ id: "clip", headSha: before.topic.headSha, addedAt: expect.any(String) }],
  });
  expect(await atHome()).toEqual(before);
  await daemon.stop();
  const again = await start(dataDir);
  expect(await atHome(again.call)).toEqual(before);

  const answered = await away.ana("POST", `${at}/media-ticket`);
  const { path: shown } = mediaTicketSchema.parse(await answered.json());
  const read = async (file: string) => (await fetch(away.origin + shown + file)).text();
  expect(await read("/evidence/clip/media/after")).toBe("0123456789");
  expect(await read("/evidence/clip/media/after/poster")).toBe("a picture");
  expect(await read("/explainer/explainer/index.html")).toMatch(
    /@layer porcelain[^]*<h1>Retries<\/h1>/,
  );
  expect(await read("/explainer/explainer/css/style.css")).toContain("red");

  await again.call("DELETE", `${at}/evidence/clip`);
  await again.call("PUT", `${at}/explainer/explainer`, { html: "<h1>Shorter</h1>" });
  expect(await away.server.storedFiles()).toEqual([]);
  expect((await away.ana("DELETE", at)).status).toBe(204);
  expect((await away.ana("GET", at)).status).toBe(404);
  expect((await again.call("GET", at)).status).toBe(404);
});

test("a change the server missed gets there with the next one", async () => {
  const { call, at, onServer } = await reviewed();
  const real = fetch;
  const missed = vi.spyOn(console, "error").mockImplementation(() => {});
  const broken = vi.spyOn(globalThis, "fetch").mockImplementation((address, init) => {
    const isKeeping = new Request(address).url.endsWith("/api/computer/topics");
    return isKeeping ? Promise.reject(new TypeError("fetch failed")) : real(address, init);
  });
  onTestFinished(() => void vi.restoreAllMocks());
  expect((await call("POST", `${at}/claims`, { claims: [limitClaim] })).status).toBe(200);
  expect(missed).toHaveBeenCalled();
  expect(await onServer()).toMatchObject({ topic: { labels: [] }, claims: [] });
  broken.mockRestore();
  await call("PUT", `${at}/labels`, { labels: ["bread"] });
  expect(await onServer()).toMatchObject({
    topic: { labels: ["bread"] },
    claims: [{ id: "limit" }],
  });
});

test("a removed project is gone from the account and the computer, and comes back empty", async () => {
  const { call, root, git, at, id, atHome } = await reviewed();
  const { project } = await atHome();
  const before = git("status", "--porcelain");
  const shown = async () => {
    const answers = [await call("GET", "/topics"), await away.ana("GET", "/topics")];
    const lists = await Promise.all(
      answers.map(async (one) => topicsSchema.parse(await one.json())),
    );
    return lists.map(({ topics }) => topics.filter((one) => one.id === id).length);
  };
  expect(await shown()).toEqual([1, 1]);
  expect((await away.ana("DELETE", `/projects/${project.id}`)).status).toBe(204);
  expect(await shown()).toEqual([0, 0]);
  expect((await call("GET", at)).status).toBe(404);
  expect((await call("DELETE", `/projects/${project.id}`)).status).toBe(404);
  expect(git("status", "--porcelain")).toBe(before);
  const added = await call("POST", "/projects", { repoPath: root, name: "Again" });
  const again = projectSchema.parse(await added.json());
  expect(again.id).not.toBe(project.id);
  const { topics } = topicsSchema.parse(await (await call("GET", "/topics")).json());
  expect(topics.filter(({ projectId }) => projectId === again.id)).toEqual([]);
});

test("an account without room says so, and the review stays as it was", async () => {
  const { call, at, root, write, atHome } = await reviewed();
  write("../clip.mp4", "0123456789");
  const after = { path: join(root, "../clip.mp4") };
  const add = (id: string) =>
    call("POST", `${at}/evidence`, { evidence: [{ id, kind: "video", title: "Clip", after }] });
  expect((await add("one")).status).toBe(200);
  await away.server.db.prepare("update topic_files set size = 2147483647, name = 'big.mp4'").run();
  const refused = await add("two");
  expect(refused.status).toBe(409);
  expect(daemonErrorSchema.parse(await refused.json()).error).toBe("storage_full");
  expect((await atHome()).evidence.map(({ id }) => id)).toEqual(["one"]);
});

test("a computer whose link was removed stops, and gets its reviews back when linked again", async () => {
  const { call, daemon, at, atHome } = await reviewed();
  const before = await atHome();
  const [own] = await linked();
  expect(own).toMatchObject({ machineId: before.project.machineId, online: true });
  expect((await away.ana("DELETE", `/computers/${own?.id}`)).status).toBe(204);
  expect((await away.ana("GET", at)).status).toBe(200);
  expect((await away.ana("PUT", `${at}/labels`, { labels: [] })).status).toBe(503);
  const state = await call("GET", "/account");
  expect(await state.json()).toEqual({ status: "off" });
  expect((await call("GET", at)).status).toBe(409);
  await away.link(daemon);
  expect(await atHome()).toEqual(before);
  expect(await (await call("GET", "/account")).json()).toMatchObject({ email: person.email });
});
