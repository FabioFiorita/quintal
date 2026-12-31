import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  changesSchema,
  commentSchema,
  linkStartedSchema,
  newsSchema,
  projectSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
} from "@porcelain/contracts";
import { startDaemon, type Replacements } from "@porcelain/daemon/start";
import { person, startAway } from "@porcelain/server/testing/away";
import type { StartingPoint } from "@quintal/api/client/local";
import {
  agents,
  comments,
  mapsClaims,
  opinions,
  sampledArea,
  searchClaims,
  seatClaims,
  stepsFor,
} from "./answers.ts";
import {
  deskCommits,
  harborMain,
  legendCommits,
  limitCommits,
  mapsAhead,
  mapsCommits,
  mapsMain,
  overtimeCommits,
  overtimeFix,
  reminderCommits,
  searchCommits,
  tideCommits,
  stormCommits,
  tideMain,
  seatCommits,
  seatReword,
  seatUncommitted,
  worksCommits,
  worksMain,
  type Commit,
} from "./harbor.ts";
import { flatCommits, folderCommits } from "./screens.ts";
import { pagesIn } from "./pages.ts";
import { startingPoints, type Ready } from "./starting-points.ts";

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const file = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const media = (name: string) => file(`media/${name}`);

const evidence = [
  {
    id: "slow-bank",
    groupTitle: "A slow bank",
    kind: "video",
    title: "Paying while the bank is slow",
    caption: "Watch the label next to seat 14A when the first attempt fails.",
    before: { path: media("before.webm"), posterPath: media("before.webp") },
    after: { path: media("after.webm"), posterPath: media("after.webp") },
  },
  {
    id: "message",
    groupTitle: "A slow bank",
    kind: "picture",
    title: "What people read when it fails",
    caption: "The new message says the seat is safe and what to do next.",
    before: { path: media("before.webp") },
    after: { path: media("after.webp") },
  },
  {
    id: "tests",
    groupTitle: "Tests",
    kind: "metric",
    title: "Checkout tests",
    caption: "Three attempts instead of five, with a bank that answers at once.",
    metric: { before: "41", after: "18", delta: "56% faster", unit: "s" },
  },
  {
    id: "kept-seats",
    kind: "metric",
    title: "Payments that keep their seat",
    caption: "A thousand payments, with a bank that fails one time in four.",
    metric: { before: "71", after: "98", delta: "27 more in 100", unit: "%" },
  },
  {
    id: "attempts",
    kind: "metric",
    title: "Attempts for one payment",
    metric: { before: "5", after: "3", delta: "2 fewer" },
  },
];

const askPretendGitHub: Replacements["askPullRequest"] = async (_root, url) =>
  url.includes("paper-maps") ? "failing" : "open";

const people = [
  ["Ana Duarte", "ana@example.com"],
  ["Theo Park", "theo@example.com"],
] as const;

function repository(root: string) {
  let hours = 0;
  const git = (folder: string, ...args: string[]) => {
    const [name, email] = people[hours % people.length] ?? people[0];
    const at = new Date(Date.UTC(2026, 0, 5, 9 + hours * 5)).toISOString();
    execFileSync("git", args, {
      cwd: folder,
      stdio: "pipe",
      env: {
        PATH: process.env.PATH,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_AUTHOR_NAME: name,
        GIT_AUTHOR_EMAIL: email,
        GIT_AUTHOR_DATE: at,
        GIT_COMMITTER_NAME: name,
        GIT_COMMITTER_EMAIL: email,
        GIT_COMMITTER_DATE: at,
      },
    });
  };
  const write = (folder: string, files: Commit["files"]) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), text);
    }
  };
  const commit = (folder: string, commits: readonly Commit[]) => {
    for (const { message, files, gone = [] } of commits) {
      hours++;
      for (const path of gone) rmSync(join(folder, path), { recursive: true });
      write(folder, files);
      git(folder, "add", "--all");
      git(folder, "commit", "--quiet", `--message=${message}`);
    }
  };
  const worktree = (name: string, commits: readonly Commit[], from = "main") => {
    const folder = `${root}-${name}`;
    git(root, "worktree", "add", "--quiet", "-b", name, folder, from);
    commit(folder, commits);
    return folder;
  };
  const squash = (name: string, title: string) => {
    git(root, "merge", "--quiet", "--squash", name);
    git(root, "commit", "--quiet", `--message=${title}`);
  };
  const switchAway = (folder: string, name: string) =>
    git(folder, "switch", "--quiet", "--create", name);
  const pushAhead = (folder: string, commits: readonly Commit[]) => {
    git(root, "init", "--quiet", "--bare", `${root}.git`);
    git(root, "remote", "add", "origin", `${root}.git`);
    commit(folder, commits);
    git(folder, "push", "--quiet", "origin", "HEAD");
    git(folder, "reset", "--quiet", "--hard", `HEAD~${commits.length}`);
  };
  mkdirSync(root, { recursive: true });
  git(root, "init", "--quiet", "--initial-branch=main");
  return { root, write, commit, worktree, squash, switchAway, pushAhead };
}

const forTheMacApp = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

const setCookie = (cookie: string): [string, string] => ["set-cookie", cookie];

const openedWith = (order: string, address: string, cookies: readonly string[]) =>
  new Response(
    `<script>
      localStorage.setItem("porcelain.changes", ${JSON.stringify(order)});
      location.replace(${JSON.stringify(`/app${address}`)});
    </script>`,
    { headers: [["content-type", "text/html"], ...cookies.map(setCookie)] },
  );

export async function startWorld({
  folder,
  pages,
  port,
  fresh = false,
  name = "workshop",
}: {
  folder: string;
  pages: string;
  port?: number;
  fresh?: boolean;
  name?: string;
}) {
  const topicIds = new Map<string, string>();
  let samplesPath = "";
  let harborId = "";
  const page = pagesIn(pages);
  const ready = Promise.withResolvers<void>();
  const away = await startAway({
    port,
    pages: async (request) => (await startPage(request)) ?? page(request),
  });
  process.env.PORCELAIN_ACCOUNT_URL = away.origin;
  const daemon = await startDaemon(
    { host: "127.0.0.1", port: "0", dataDir: join(folder, "data") },
    { ...agents, askPullRequest: askPretendGitHub, machine: { name }, tunnels: away.tunnels },
  );
  const { url, token, answer } = daemon;
  await away.link(daemon);

  const askServer = async (path: string, body: object) =>
    away.server.fetch(
      new Request(`${away.origin}/api${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: away.origin },
        body: JSON.stringify(body),
      }),
    );
  const cookies = (await askServer("/auth/sign-in/email", person)).headers.getSetCookie();

  async function linkAnother() {
    const started = await askServer("/links", { name: "attic" });
    return linkStartedSchema.parse(await started.json()).code;
  }

  async function startPage(request: Request) {
    const name = /^\/start\/([a-z-]+)$/.exec(new URL(request.url).pathname)?.[1];
    if (name === undefined) return undefined;
    if (request.method === "OPTIONS") return new Response(null, { headers: forTheMacApp });
    if (name === "id-token") {
      const asked = (await request.json()) as Parameters<typeof away.server.idToken>;
      return Response.json(await away.server.idToken(...asked));
    }
    await ready.promise;
    away.turn("on");
    if (name === "world") {
      await away.server.forgetAccount("ana@example.com");
      return Response.json({
        ...person,
        topics: Object.fromEntries(topicIds),
        samples: samplesPath,
        asks: `/projects/${harborId}/ask`,
      });
    }
    const point = new Map<string, StartingPoint<Ready>>(Object.entries(startingPoints)).get(name);
    if (!point) return new Response(`There is no starting point ${name}.`, { status: 404 });
    let order = "related";
    const address = await point.open?.({
      organize: (next) => {
        order = next;
      },
      turnOff: () => away.turn("off"),
      linkAnother,
      at: (topic, page) => `/topics/${topicIds.get(topic)}/${page}`,
      page: (path) => path,
      asks: () => `/projects/${harborId}/ask`,
      samples: (search) => `${samplesPath}${search}`,
    });
    if (request.headers.get("accept") === "application/json") {
      return Response.json(
        { ...person, order, address: address ?? null },
        { headers: forTheMacApp },
      );
    }
    if (address) return openedWith(order, address, cookies);
    const forget = cookies.map((one) => `${one.split(";")[0]}; Path=/; Max-Age=0`);
    return openedWith(order, `/topics/${topicIds.get("seat")}/review`, forget);
  }

  async function everythingSent() {
    const { topics } = topicsSchema.parse(await call("GET", "/topics"));
    const isSent = async () => {
      const news = newsSchema.parse(await (await away.ana("GET", "/news")).json());
      const versions = new Map(news.topics.map((one) => [one.topicId, one.version]));
      return topics.every(({ id, version }) => (versions.get(id) ?? 0) >= version);
    };
    while (!(await isSent())) await wait(200);
  }

  function made(firstReview: () => Promise<void>) {
    ready.resolve();
    return {
      url: away.origin,
      daemon: { url, token },
      person,
      turn: away.turn,
      confirmEmail: away.server.confirmEmail,
      firstReview,
      async stop() {
        await daemon.stop();
        await away.stop();
      },
    };
  }

  async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    const response = await answer(
      new Request(`${url}/api${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body === undefined ? null : JSON.stringify(body),
      }),
    );
    if (!response.ok) throw new Error(`${method} ${path}: ${await response.text()}`);
    return response.status === 204 ? undefined : response.json();
  }

  const project = async (name: string, repoPath: string) =>
    projectSchema.parse(await call("POST", "/projects", { name, repoPath })).id;

  async function startedProject(name: string, repoPath: string) {
    const id = await project(name, repoPath);
    const checker = { agent: "claude", model: "opus", effort: "high" };
    await call("PUT", `/projects/${id}`, { checker });
    return id;
  }

  async function topic(key: string, details: Record<string, unknown>) {
    const { id } = topicSchema.parse(await call("POST", "/topics", { slug: key, ...details }));
    topicIds.set(key, id);
    return `/topics/${id}`;
  }

  async function approve(path: string, claimId: string) {
    const { headSha } = topicDetailSchema.parse(await call("GET", path)).topic;
    await call("PUT", `${path}/claims/${claimId}/decision`, { choice: "approve", headSha });
  }

  async function say(path: string, target: Record<string, unknown>, body: string) {
    const comment = commentSchema.parse(await call("POST", `${path}/comments`, { target, body }));
    await call("POST", `${path}/send`, { commentIds: [comment.id] });
    return `${path}/comments/${comment.id}`;
  }

  async function approveChange(path: string, answered: string) {
    const { headSha } = topicDetailSchema.parse(await call("GET", path)).topic;
    const { id } = commentSchema.parse(await call("PUT", `${path}/approval`, { headSha }));
    await call("POST", `${path}/comments/${id}/reply`, { body: answered });
    await call("PATCH", `${path}/comments/${id}`, { seen: true });
  }

  async function writeSteps(path: string) {
    const changes = async () => changesSchema.parse(await call("GET", `${path}/changes`));
    const { files } = await changes();
    await call("PUT", `${path}/changes/groups`, {
      groups: stepsFor(files.map((file) => file.path)),
    });
    while ((await changes()).related?.reading) await wait(50);
    for (const { text, comment } of (await changes()).related?.surprises ?? []) {
      const body = opinions[text];
      if (comment && body) await call("POST", `${path}/comments/${comment}/reply`, { body });
    }
  }

  const claims = (key: string, given: typeof seatClaims) => ({
    claims: given.map(({ title, statement, citations }, index) => ({
      id: `${key}-${index + 1}`,
      title,
      statement,
      citations,
    })),
  });

  async function firstReview() {
    const tide = repository(join(folder, "code", "tide-tables"));
    tide.commit(tide.root, tideMain);
    const projectId = await project("Tide Tables", tide.root);
    await topic("tide", {
      projectId,
      title: "Read the tide from the harbor's own gauge",
      baseRef: "main",
      worktreePath: tide.worktree("own-gauge", tideCommits),
    });
  }
  if (fresh) return made(firstReview);

  const harbor = repository(join(folder, "harbor-tickets"));
  harbor.commit(harbor.root, harborMain);
  const seatFolder = harbor.worktree("keep-the-seat", seatCommits);
  harborId = await startedProject("Harbor Tickets", harbor.root);

  const reminders = harbor.worktree("evening-reminders", reminderCommits);
  const reminder = await topic("reminders", {
    projectId: harborId,
    title: "Remind people the evening before",
    draft: true,
    baseRef: "main",
    worktreePath: reminders,
  });

  harbor.worktree("ticket-desks", deskCommits);
  const limit = await topic("limit", {
    projectId: harborId,
    title: "One rate limit for every ticket desk",
    story: {
      why: "Each desk counted requests in its own way, so a busy one could still slow the others down.",
      now: "Every desk uses the same limit, and somebody who is stopped learns when to try again.",
    },
    baseRef: "ticket-desks",
    worktreePath: harbor.worktree("shared-limit", limitCommits, "ticket-desks"),
    agentTarget: { kind: "t3", threadId: "harbor-limits", label: "Harbor Tickets" },
  });
  await writeSteps(limit);
  await call("POST", `${limit}/samples`);
  const answerLines = (side: string, line: number) => ({
    on: "lines",
    path: "src/answer.ts",
    side,
    startLine: line,
    endLine: line,
  });
  const question = await say(limit, answerLines("before", 2), comments.answered);
  await call("POST", `${question}/reply`, { body: comments.answer });
  await call("PATCH", await say(limit, answerLines("after", 4), comments.settled), { done: true });
  await say(limit, answerLines("after", 5), comments.fails);

  harbor.worktree("flat-screens", flatCommits);
  const screenFolder = harbor.worktree("screen-folders", folderCommits.slice(0, 1), "flat-screens");
  const screens = await topic("screens", {
    projectId: harborId,
    title: "Give each screen its own folder",
    story: {
      why: "All nine screens loaded at the start, even the ones nobody opened.",
      now: "The app opens sooner, and it remembers the pier somebody chose.",
    },
    baseRef: "flat-screens",
    worktreePath: screenFolder,
    agentTarget: { kind: "t3", threadId: "harbor-screens", label: "Harbor Tickets" },
  });
  await approveChange(screens, comments.changedAfter);
  harbor.commit(screenFolder, folderCommits.slice(1));
  await writeSteps(screens);
  await call("POST", `${screens}/questions`, {
    question: "Some people saved links to the old screens. What should those links do?",
    choices: ["Open the new screen", "Open the start page"],
    recommended: "Open the new screen",
  });

  const search = await topic("search", {
    projectId: harborId,
    title: "Find a ferry without reading every departure",
    story: {
      why: "",
      now: "A search looks its route up instead of reading 14,000 departures.",
    },
    baseRef: "main",
    worktreePath: harbor.worktree("faster-search", searchCommits),
    prNumber: 131,
    prUrl: "https://example.com/harbor-tickets/pull/131",
  });
  await call("POST", `${search}/claims`, claims("search", searchClaims));
  await writeSteps(search);
  await call("POST", `${search}/claims/recheck`, { claimIds: ["search-1", "search-2"] });

  const tide = repository(join(folder, "tide-tables"));
  tide.commit(tide.root, tideMain);
  const tideId = await startedProject("Tide Tables", tide.root);
  const gauge = await topic("gauge", {
    projectId: tideId,
    title: "Read the tide from the harbor's own gauge",
    baseRef: "main",
    worktreePath: tide.worktree("own-gauge", tideCommits),
    prNumber: 12,
  });
  const storm = await topic("storm", {
    projectId: tideId,
    title: "Warn before a storm tide",
    baseRef: "main",
    worktreePath: tide.worktree("storm-warning", stormCommits),
    prNumber: 14,
  });
  const { files } = changesSchema.parse(await call("GET", `${storm}/changes`));
  const read = { scope: "topic", reviewed: true, files: files.slice(0, 1) };
  await call("PUT", `${storm}/changes/reviewed`, read);
  tide.squash("own-gauge", "Read the harbor's own gauge (#12)");
  tide.squash("storm-warning", "Warn before a storm tide (#14)");
  await call("GET", storm);
  await call("PUT", `${gauge}/archive`, { archived: true });

  const works = repository(join(folder, "ferry-works"));
  works.commit(works.root, worksMain);
  const worksId = await startedProject("Ferry Works", works.root);
  samplesPath = `/projects/${worksId}/samples`;
  await call("POST", samplesPath, { area: sampledArea });
  const crossing = await topic("crossing", {
    projectId: worksId,
    title: "Show a crossing only to its own crew",
    baseRef: "main",
    worktreePath: works.worktree("own-crossings", worksCommits),
    agentTarget: { kind: "t3", threadId: "own-crossings", label: "Ferry Works" },
  });
  await approveChange(crossing, comments.finished);

  const overtimeFolder = works.worktree("night-overtime", overtimeCommits);
  const overtime = await topic("overtime", {
    projectId: worksId,
    title: "Pay more for crossings that end at night",
    baseRef: "main",
    worktreePath: overtimeFolder,
    agentTarget: { kind: "t3", threadId: "ferry-overtime", label: "Ferry Works" },
  });
  const first = changesSchema.parse(await call("GET", `${overtime}/changes`));
  await call("PUT", `${overtime}/changes/reviewed`, {
    scope: "topic",
    reviewed: true,
    files: first.files,
  });
  const night = { on: "lines", path: "apps/office/src/overtime.ts", startLine: 7, endLine: 7 };
  const midnight = await say(overtime, night, comments.midnight);
  works.commit(overtimeFolder, [overtimeFix]);
  await call("POST", `${midnight}/reply`, { body: comments.midnightAnswer, done: true });
  await call("PATCH", midnight, { seen: true });

  const maps = repository(join(folder, "paper-maps"));
  maps.commit(maps.root, mapsMain);
  const mapsId = await project("Paper Maps", maps.root);
  const legendFolder = maps.worktree("legend", legendCommits);
  await topic("legend", {
    projectId: mapsId,
    title: "A legend that explains every symbol",
    baseRef: "main",
    worktreePath: legendFolder,
  });
  maps.switchAway(legendFolder, "print-margins");
  const scaleFolder = maps.worktree("scale-bar", mapsCommits);
  maps.pushAhead(scaleFolder, mapsAhead);
  const mapsTopic = await topic("maps", {
    projectId: mapsId,
    title: "A scale bar on every page",
    baseRef: "main",
    worktreePath: scaleFolder,
    prNumber: 24,
    prUrl: "https://example.com/paper-maps/pull/24",
  });
  await call("POST", `${mapsTopic}/claims`, claims("maps", mapsClaims));
  await writeSteps(mapsTopic);

  const seat = await topic("seat", {
    projectId: harborId,
    title: "Keep the seat while a payment retries",
    story: {
      why: "When the bank was slow, people lost the seat they were paying for.",
      now: "The seat stays theirs for two more minutes, and they can pay again.",
    },
    asked:
      "People tell us they lose their seat when the bank is slow. Keep it for them while the payment is tried again, and tell them what to do when it fails.",
    baseRef: "main",
    worktreePath: seatFolder,
    prNumber: 128,
    prUrl: "https://example.com/harbor-tickets/pull/128",
    prTitle: "Keep the seat while a payment retries",
    agentTarget: { kind: "t3", threadId: "harbor-seats", label: "Harbor Tickets" },
  });
  await call("PUT", `${seat}/explainer/explainer`, {
    title: "Keep the seat while a payment retries",
    htmlPath: file("explainer/index.html"),
    writtenBy: "builder",
  });
  await call("POST", `${seat}/evidence`, { evidence });
  await call("POST", `${seat}/claims`, claims("seat", seatClaims));
  await call("POST", `${seat}/claims/recheck`, {
    claimIds: ["seat-1", "seat-2", "seat-3", "seat-4"],
  });
  await topic("search", { projectId: harborId, after: topicIds.get("seat") });
  await approve(seat, "seat-1");
  await approve(seat, "seat-4");
  harbor.commit(seatFolder, [seatReword]);
  await writeSteps(seat);
  harbor.write(seatFolder, seatUncommitted);
  await call("GET", seat);
  for (const path of [search, reminder]) {
    await call("PUT", `${path}/labels`, { labels: ["routine"] });
  }
  await everythingSent();
  return made(firstReview);
}
