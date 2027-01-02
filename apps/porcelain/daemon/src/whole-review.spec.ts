import { readdirSync, truncateSync } from "node:fs";
import { join } from "node:path";
import { inspect } from "node:util";
import {
  commentSchema,
  computersSchema,
  daemonErrorSchema,
  mediaTicketSchema,
  newsSchema,
  projectSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
} from "@porcelain/contracts";
import { person, startAway } from "@porcelain/server/testing/away";
import { afterAll, afterEach, beforeAll, expect, onTestFinished, test, vi } from "vitest";
import { startDaemon } from "./start.ts";
import { limitClaim, temporaryFolder, testRepository } from "./testing.ts";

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

const filesIn = (dataDir: string) =>
  readdirSync(join(dataDir, "files"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ name }) => name);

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
  const fromAway = async () => topicDetailSchema.parse(await (await away.ana("GET", at)).json());
  return { ...repository, daemon, dataDir, call, id, at, atHome, fromAway };
}

test("a daemon that stops first finishes what it was already asked", async () => {
  const { daemon, at } = await reviewed();
  const headers = { authorization: `Bearer ${daemon.token}` };
  const asked = daemon.answer(new Request(`${daemon.url}/api${at}`, { headers }));
  await daemon.stop();
  expect((await asked).status).toBe(200);
});

test("a review stays on the computer, and the person reads it with its files from anywhere", async () => {
  const { write, root, daemon, dataDir, call, at, atHome, fromAway } = await reviewed();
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

  const before = await fromAway();
  expect(before).toMatchObject({
    claims: [{ id: "limit" }],
    comments: [{ id: commentId }],
    evidence: [{ id: "clip", headSha: before.topic.headSha, addedAt: expect.any(String) }],
  });
  await daemon.stop();
  const again = await start(dataDir);
  expect(await atHome(again.call)).toEqual(before);

  const [evidence] = before.evidence;
  const [page] = before.explainers;
  const files = [
    `/evidence/${evidence?.after?.path}`,
    `/evidence/${evidence?.after?.posterPath}`,
    `/pages/${page?.assetDir}/${page?.entry}`,
    `/pages/${page?.assetDir}/css/style.css`,
  ];
  await expect.poll(async () => (await away.server.storedFiles()).length).toBe(4);
  await away.server.forgetFiles();
  const answered = await away.ana("POST", `${at}/media-ticket`);
  const { path: shown } = mediaTicketSchema.parse(await answered.json());
  const read = async (file: string) => (await fetch(away.origin + shown + file)).text();
  const [video, poster, html, style] = await Promise.all(files.map(read));
  expect([video, poster, style]).toEqual(["0123456789", "a picture", "h1 { color: red }"]);
  expect(html).toMatch(/^<!doctype html>[^]*@layer porcelain[^]*<h1>Retries<\/h1>$/);
  expect(await away.server.storedFiles()).toHaveLength(4);

  await again.call("DELETE", `${at}/evidence/clip`);
  await again.call("PUT", `${at}/explainer/explainer`, { html: "<h1>Shorter</h1>" });
  const [shorter] = (await atHome(again.call)).explainers;
  expect(await read(`/pages/${shorter?.assetDir}/index.html`)).toContain("<h1>Shorter</h1>");
  expect(filesIn(dataDir)).toEqual([expect.stringContaining("index.html")]);
  expect((await away.ana("DELETE", at)).status).toBe(204);
  expect((await away.ana("GET", at)).status).toBe(404);
  expect((await again.call("GET", at)).status).toBe(404);
  expect(filesIn(dataDir)).toEqual([]);
});

test("a picture or video that is too big is refused, and the review stays as it was", async () => {
  const { call, at, root, write, atHome } = await reviewed();
  write("../clip.mp4", "0");
  truncateSync(join(root, "../clip.mp4"), 96 * 1024 * 1024);
  const clip = {
    id: "clip",
    kind: "video",
    title: "Clip",
    after: { path: join(root, "../clip.mp4") },
  };
  const refused = await call("POST", `${at}/evidence`, { evidence: [clip] });
  expect(daemonErrorSchema.parse(await refused.json()).error).toBe("file_too_large");
  expect((await atHome()).evidence).toEqual([]);
});

test("news the server missed gets there with the next change", async () => {
  const { call, at, id, atHome } = await reviewed();
  const real = fetch;
  const missed = vi.spyOn(console, "error").mockImplementation(() => {});
  const broken = vi.spyOn(globalThis, "fetch").mockImplementation((address, init) => {
    const { method, url } = new Request(address, init);
    const isTelling = method === "PUT" && url.endsWith("/api/computer");
    return isTelling ? Promise.reject(new TypeError("fetch failed")) : real(address, init);
  });
  onTestFinished(() => void vi.restoreAllMocks());
  const known = async () => {
    const { topics } = newsSchema.parse(await (await away.ana("GET", "/news")).json());
    return topics.find(({ topicId }) => topicId === id)?.version;
  };
  const before = await known();
  expect((await call("POST", `${at}/claims`, { claims: [limitClaim] })).status).toBe(200);
  expect(missed).toHaveBeenCalled();
  expect(await known()).toBe(before);
  broken.mockRestore();
  await call("PUT", `${at}/labels`, { labels: ["bread"] });
  expect(await known()).toBe((await atHome()).topic.version);
});

test("a phone hears once that a review is ready", async () => {
  const { call, at, root } = await reviewed();
  await away.ana("PUT", "/notifications/phone", {
    pushToken: "ExponentPushToken[ana]",
    language: "en",
  });
  const heard = async () => {
    await away.server.flushBackground();
    return away.server.pushes.sent.splice(0).map(({ data }) => data.kind);
  };
  await heard();
  const { topics } = topicsSchema.parse(await (await call("GET", "/topics")).json());
  const save = (details: object) =>
    call("POST", "/topics", { projectId: topics[0]?.projectId, slug: "second", ...details });
  await save({ title: "Second", draft: true, worktreePath: root });
  expect(await heard()).toEqual([]);
  await save({ draft: false });
  expect(await heard()).toEqual(["ready"]);
  await call("PUT", `${at}/labels`, { labels: ["bread"] });
  expect(await heard()).toEqual([]);
});

test("a removed project is gone from the computer, and comes back empty", async () => {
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

test("a computer whose link was removed stops, and has its reviews when linked again", async () => {
  const { call, daemon, at, atHome } = await reviewed();
  const before = await atHome();
  const [own] = await linked();
  expect(own).toMatchObject({ machineId: before.project.machineId, online: true });
  expect((await away.ana("DELETE", `/computers/${own?.id}`)).status).toBe(204);
  expect((await away.ana("GET", at)).status).toBe(404);
  const state = await call("GET", "/account");
  expect(await state.json()).toEqual({ status: "off" });
  expect((await call("GET", at)).status).toBe(409);
  await away.link(daemon);
  expect(await atHome()).toEqual(before);
  expect(await (await call("GET", "/account")).json()).toMatchObject({ email: person.email });
});

async function rowsOnServer() {
  const { db } = away.server;
  const { results } = await db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all();
  const tables = results.map(async ({ name }: { name: string }) => {
    const rows = await db.prepare(`SELECT * FROM "${name}"`).all();
    return [name, rows.results];
  });
  return JSON.stringify(await Promise.all(tables));
}

test("a secret in the code, the review or a comment never stays in the server's database, logs or error reports", async () => {
  const secret = "sk-made-up-4f9a7c21";
  const logs = (["debug", "info", "log", "warn", "error"] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation(() => {}),
  );
  onTestFinished(() => void vi.restoreAllMocks());
  const { commit, write, call, id, at, atHome, fromAway } = await reviewed();
  const code = `export const key = "${secret}";\n`;
  commit("Add the bank's key", { ".gitignore": ".env\n", [`src/${secret}.ts`]: code });
  write(".env", `KEY=${secret}\n`);
  const { project } = await atHome();
  const story = { why: secret, now: secret };
  const review = { projectId: project.id, slug: "limit", title: secret, story };
  expect((await call("POST", "/topics", review)).status).toBe(200);
  const claims = [{ ...limitClaim, statement: secret }];
  expect((await call("POST", `${at}/claims`, { claims })).status).toBe(200);
  const briefing = { html: `<p>${secret}</p>` };
  expect((await call("PUT", `${at}/explainer/explainer`, briefing)).status).toBe(200);
  const comment = { target: { on: "topic" }, body: secret };
  const say = () => away.ana("POST", `${at}/comments`, comment);
  expect((await say()).status).toBe(200);

  const file = (path: string) =>
    away.ana("GET", `/projects/${project.id}/file?${new URLSearchParams({ path })}`);
  expect(await (await file(`src/${secret}.ts`)).json()).toMatchObject({ content: code });
  expect((await file(".env")).status).toBe(404);
  expect(await fromAway()).toMatchObject({
    topic: { title: secret, story },
    claims: [{ statement: secret }],
    comments: [{ messages: [{ body: secret }] }],
  });

  const { db } = away.server;
  const prepare = db.prepare.bind(db);
  const broken = vi.spyOn(db, "prepare").mockImplementation((sql: string) => {
    if (sql.includes('"computers"')) throw new Error(`The database failed on ${secret}`);
    return prepare(sql);
  });
  await expect(say()).rejects.toThrow("The database failed");
  await expect(file(`src/${secret}.ts`)).rejects.toThrow("The database failed");
  broken.mockRestore();
  await away.server.flushBackground();

  const reports = away.server.errorReports();
  expect(reports.map(({ task }) => task)).toEqual(
    expect.arrayContaining([
      expect.stringContaining("/comments"),
      expect.stringContaining("/file"),
    ]),
  );
  const rows = await rowsOnServer();
  expect(rows).toContain(id);
  expect(rows).not.toContain(secret);
  expect(JSON.stringify(reports)).not.toContain(secret);
  const logged = logs.map(({ mock }) => mock.calls);
  expect(inspect(logged, { depth: null })).not.toContain(secret);
});
