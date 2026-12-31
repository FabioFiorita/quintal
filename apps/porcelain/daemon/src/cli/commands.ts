import { readFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { parseArgs, type ParseArgsConfig } from "node:util";
import {
  accountLinkSchema,
  addClaimsSchema,
  addEvidenceSchema,
  askReviewerSchema,
  changeScopes,
  changesSchema,
  claimsSchema,
  commentSchema,
  deliveriesSchema,
  evidenceListSchema,
  explainerKinds,
  explainerWriters,
  explainerSummarySchema,
  groupingSchema,
  projectSchema,
  projectsSchema,
  replyToCommentSchema,
  reviewTextSchema,
  saveExplainerSchema,
  saveTopicSchema,
  setChangeGroupsSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
} from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import qrcode from "qrcode";
import { z } from "zod";
import { agentNamed, callingAgent } from "./calling-agent.ts";
import { daemonHome, daemonInBackground, loginPath } from "../background/index.ts";
import { commandFor, cliProgram, openDataDir, SetupError } from "../config.ts";
import { pause } from "../scheduler.ts";
import { startDaemon } from "../start.ts";
import { connect, type DaemonClient } from "./client.ts";
import { guide } from "./guide.ts";

const text = { type: "string" } as const;

function parsed<const Options extends NonNullable<ParseArgsConfig["options"]>>(
  args: readonly string[],
  options: Options,
) {
  return parseArgs({ args: [...args], options, allowPositionals: true });
}

function needed(value: string | undefined, name: string) {
  if (value === undefined) throw new SetupError(`${name} is missing.`);
  return value;
}

function jsonIn(written: string, from: string): unknown {
  try {
    return JSON.parse(written);
  } catch {
    throw new SetupError(`${from} isn't JSON.`);
  }
}

function listFrom(file: string, key: string) {
  const content = jsonIn(readFileSync(file, "utf8"), file);
  return Array.isArray(content) ? { [key]: content } : content;
}

const path = (chosen: string | undefined) => (chosen === undefined ? undefined : resolve(chosen));

async function topicNamed(named: string | undefined) {
  const topic = needed(named, "--topic");
  const daemon = connect();
  return { daemon, ...(await daemon.topic(topic)) };
}

async function start(args: readonly string[]) {
  const { values } = parsed(args, { host: text, port: text, "data-dir": text });
  const { url, dataDir } = await startDaemon({
    host: values.host,
    port: values.port,
    dataDir: values["data-dir"],
  });
  const { hostname: host, port } = new URL(url);
  return { status: "running", url, host, port: Number(port), dataDir };
}

function inBackground() {
  const dataDir = openDataDir(process.env.PORCELAIN_DATA_DIR);
  const { PORCELAIN_ACCOUNT_URL, PORCELAIN_HOST, PORCELAIN_PORT } = process.env;
  const chosen = Object.entries({ PORCELAIN_ACCOUNT_URL, PORCELAIN_HOST, PORCELAIN_PORT });
  const service = daemonInBackground(dataDir, async () => ({
    program: [...cliProgram(), "daemon", "start"],
    environment: {
      ...Object.fromEntries(chosen.flatMap(([name, value]) => (value ? [[name, value]] : []))),
      PATH: await loginPath(),
      PORCELAIN_APP_VERSION: appVersion.version,
      PORCELAIN_DATA_DIR: dataDir,
    },
  }));
  return { dataDir, service, home: daemonHome(dataDir) };
}

async function install() {
  const { dataDir, service, home } = inBackground();
  await service.stop();
  if (await home.account()) {
    throw new SetupError(`Porcelain already runs at ${home.address()}. Stop that one first.`);
  }
  await service.start();
  return { status: "running", url: home.address(), dataDir, log: home.log };
}

async function uninstall() {
  await inBackground().service.stop();
  return "Porcelain no longer runs in the background. Its folder and its link stay.";
}

function storyFrom({ why, now }: { why?: string | undefined; now?: string | undefined }) {
  if (why === undefined && now === undefined) return undefined;
  return { why: needed(why, "--why"), now: needed(now, "--now") };
}

const ownCommand = () => commandFor(openDataDir(process.env.PORCELAIN_DATA_DIR));

async function projectFor(daemon: DaemonClient, named: string | undefined, here: string) {
  const { projects } = await daemon.call(projectsSchema, "GET", "/projects");
  const known = projects.find(({ id, name }) => named !== undefined && [id, name].includes(named));
  const project =
    known ??
    (await daemon.call(projectSchema, "POST", "/projects", { name: named, repoPath: here }));
  return { projectId: project.id, isNamed: known !== undefined };
}

async function reviewToSave(
  daemon: DaemonClient,
  {
    topic,
    slug,
    project,
    worktree,
  }: Partial<Record<"topic" | "slug" | "project" | "worktree", string>>,
) {
  if (topic !== undefined) {
    const known = await daemon.topic(topic);
    return { slug: known.slug, projectId: known.projectId, known, isNamed: true };
  }
  const wanted = needed(slug, "--slug");
  const { projectId, isNamed } = await projectFor(daemon, project, path(worktree) ?? process.cwd());
  const { topics } = await daemon.call(topicsSchema, "GET", "/topics");
  const known = topics.find((one) => one.projectId === projectId && one.slug === wanted);
  return { slug: wanted, projectId, known, isNamed };
}

async function upsertTopic(args: readonly string[]) {
  const { values } = parsed(args, {
    topic: text,
    project: text,
    slug: text,
    title: text,
    worktree: text,
    branch: text,
    base: text,
    pr: text,
    "pr-url": text,
    "t3-thread": text,
    "codex-thread": text,
    "claude-session": text,
    "orca-address": text,
    why: text,
    now: text,
    asked: text,
    after: text,
    draft: { type: "boolean", default: false },
  });
  const daemon = connect();
  const { slug, projectId, known, isNamed } = await reviewToSave(daemon, values);
  const startsHere = !isNamed && !known && values.branch === undefined;
  const alreadyKnown = known !== undefined && known.agentTarget.kind !== "copy";
  const agent = agentNamed({
    t3: values["t3-thread"],
    orca: values["orca-address"],
    codex: values["codex-thread"],
    claude: values["claude-session"],
  });
  const body = saveTopicSchema.parse({
    projectId,
    slug,
    title: values.title,
    story: storyFrom(values),
    after: values.after === undefined ? undefined : (await daemon.topic(values.after)).id,
    draft: values.draft,
    asked: values.asked === undefined ? undefined : readFileSync(values.asked, "utf8"),
    worktreePath: path(values.worktree) ?? (startsHere ? process.cwd() : undefined),
    branch: values.branch,
    baseRef: values.base,
    prNumber: values.pr === undefined ? undefined : Number(values.pr),
    prUrl: values["pr-url"],
    agentTarget: agent ?? (alreadyKnown ? undefined : callingAgent(process.env)),
  });
  const topic = await daemon.call(topicSchema, "POST", "/topics", body);
  const account = await showLink();
  const check = `${ownCommand()} comments check --topic ${topic.id}`;
  return {
    ...topic,
    ...(account.status === "linked" && {
      reviewUrl: `${account.openAt}topics/${topic.id}/review`,
    }),
    next: `Give the person the address in reviewUrl. When they ask you to check Porcelain, run: ${check}`,
  };
}

async function addProject(args: readonly string[]) {
  const { values, positionals } = parsed(args, { name: text });
  const made = { name: values.name, repoPath: path(positionals[0]) ?? process.cwd() };
  return connect().call(projectSchema, "POST", "/projects", made);
}

async function printGuide(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const topic = values.topic === undefined ? undefined : await connect().topic(values.topic);
  return guide(ownCommand(), topic?.id);
}

async function setExplainer(args: readonly string[]) {
  const { values } = parsed(args, {
    topic: text,
    file: text,
    "asset-dir": text,
    title: text,
    kind: { type: "string", default: explainerKinds[0] },
    by: { type: "string", default: explainerWriters[0] },
  });
  const { daemon, id } = await topicNamed(values.topic);
  const body = saveExplainerSchema.parse({
    title: values.title,
    htmlPath: path(needed(values.file, "--file")),
    assetDir: path(values["asset-dir"]),
    writtenBy: values.by,
  });
  const kind = z.enum(explainerKinds).parse(values.kind);
  return daemon.call(explainerSummarySchema, "PUT", `/topics/${id}/explainer/${kind}`, body);
}

async function addClaim(args: readonly string[]) {
  const { values } = parsed(args, {
    topic: text,
    id: text,
    title: text,
    statement: text,
    citations: text,
    "from-json": text,
  });
  const { "from-json": file, id: claimId, title, statement, citations } = values;
  const one = {
    id: claimId,
    title,
    statement,
    citations: jsonIn(citations ?? "[]", "--citations"),
  };
  const body = addClaimsSchema.parse(file ? listFrom(file, "claims") : { claims: [one] });
  const { daemon, id } = await topicNamed(values.topic);
  return daemon.call(claimsSchema, "POST", `/topics/${id}/claims`, body);
}

async function addEvidence(args: readonly string[]) {
  const { values } = parsed(args, { topic: text, "from-json": text });
  const file = needed(values["from-json"], "--from-json");
  const { evidence } = addEvidenceSchema.parse(listFrom(file, "evidence"));
  const from = (media: (typeof evidence)[number]["before"]) =>
    media && {
      ...media,
      path: resolve(dirname(file), media.path),
      posterPath: media.posterPath && resolve(dirname(file), media.posterPath),
    };
  const body = {
    evidence: evidence.map((item) => ({
      ...item,
      before: from(item.before),
      after: from(item.after),
    })),
  };
  const { daemon, id } = await topicNamed(values.topic);
  return daemon.call(evidenceListSchema, "POST", `/topics/${id}/evidence`, body);
}

async function setGroups(args: readonly string[]) {
  const { values } = parsed(args, { topic: text, "from-json": text });
  const file = needed(values["from-json"], "--from-json");
  const body = setChangeGroupsSchema.parse(listFrom(file, "groups"));
  const { daemon, id } = await topicNamed(values.topic);
  return daemon.call(groupingSchema, "PUT", `/topics/${id}/changes/groups`, body);
}

async function showGroups(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const { daemon, id } = await topicNamed(values.topic);
  const { files, related } = await daemon.call(changesSchema, "GET", `/topics/${id}/changes`);
  if (related === null) return { groups: [], other: files.map(({ path: file }) => file) };
  const supports = new Set(files.filter((file) => file.supporting).map((file) => file.path));
  const groups = related.groups.map(({ core, repeats, sections, evidence, quick, ...group }) => {
    const named = new Set(sections.flatMap((section) => [...section.core, ...section.repeats]));
    const backs = (file: string) => !quick && supports.has(file);
    const supporting = [...core, ...repeats].filter(backs);
    const own = (file: string) => !named.has(file) && !backs(file);
    return {
      ...group,
      quick,
      files: new Set([...core, ...repeats]).size,
      supportingFiles: supporting.length,
      core: core.filter(own),
      repeats: repeats.filter(own),
      sections,
      supporting,
      evidence,
    };
  });
  return { ...related, groups };
}

async function resetReview(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const { daemon, id } = await topicNamed(values.topic);
  const changes = `/topics/${id}/changes`;
  let reset = 0;
  for (const scope of changeScopes) {
    const { files } = await daemon.call(changesSchema, "GET", `${changes}?scope=${scope}`);
    if (files.length === 0) continue;
    const marks = files.map(({ path: file, fingerprint }) => ({ path: file, fingerprint }));
    const body = { scope, reviewed: false, files: marks };
    await daemon.call(z.undefined(), "PUT", `${changes}/reviewed`, body);
    reset += files.filter(({ reviewed }) => reviewed).length;
  }
  return { reset };
}

const removes = (part: "claims" | "evidence") => async (args: readonly string[]) => {
  const { values, positionals } = parsed(args, { topic: text });
  const { daemon, id } = await topicNamed(values.topic);
  const removed = needed(positionals[0], "The id to remove");
  await daemon.call(z.undefined(), "DELETE", `/topics/${id}/${part}/${removed}`);
  return { removed };
};

async function listDecisions(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const { daemon, id } = await topicNamed(values.topic);
  const { claims } = await daemon.call(topicDetailSchema, "GET", `/topics/${id}`);
  const { deliveries } = await daemon.call(deliveriesSchema, "GET", `/topics/${id}/deliveries`);
  return {
    decisions: claims.flatMap(({ id: claimId, title, decision }) =>
      decision ? [{ claimId, title, ...decision }] : [],
    ),
    messages: deliveries.map(({ copyText, status, createdAt }) => ({
      createdAt,
      status,
      text: copyText,
    })),
  };
}

async function topicHere(named: string | undefined) {
  if (named !== undefined) return topicNamed(named);
  const daemon = connect();
  const { topics } = await daemon.call(topicsSchema, "GET", "/topics");
  const here = `${process.cwd()}${sep}`;
  const found = topics.filter(
    ({ status, worktreePath }) =>
      status !== "closed" && worktreePath !== null && here.startsWith(`${worktreePath}${sep}`),
  );
  if (found.length === 1 && found[0]) return { daemon, ...found[0] };
  const choices = (found.length > 0 ? found : topics).map(({ id, title }) => `${id} ${title}`);
  throw new SetupError(["Say which topic with --topic:", ...choices].join("\n"));
}

async function checkComments(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const { daemon, id, title } = await topicHere(values.topic);
  const review = await daemon.call(reviewTextSchema, "POST", `/topics/${id}/check`);
  return review.text || `Nothing in "${title}" waits for you.`;
}

async function replyToComment(args: readonly string[]) {
  const { values, positionals } = parsed(args, {
    topic: text,
    body: text,
    done: { type: "boolean", default: false },
  });
  const body = replyToCommentSchema.parse({ body: values.body, done: values.done });
  const { daemon, id } = await topicHere(values.topic);
  const comment = needed(positionals[0], "The comment's id");
  return daemon.call(commentSchema, "POST", `/topics/${id}/comments/${comment}/reply`, body);
}

async function askReviewer(args: readonly string[]) {
  const { values } = parsed(args, {
    topic: text,
    question: text,
    answer: { type: "string", multiple: true, default: [] },
    recommend: text,
  });
  const body = askReviewerSchema.parse({
    question: values.question,
    choices: values.answer,
    recommended: values.recommend,
  });
  const { daemon, id } = await topicHere(values.topic);
  return daemon.call(commentSchema, "POST", `/topics/${id}/questions`, body);
}

async function withdrawQuestion(args: readonly string[]) {
  const { values, positionals } = parsed(args, { topic: text });
  const { daemon, id } = await topicHere(values.topic);
  const question = needed(positionals[0], "The question's id");
  await daemon.call(z.unknown(), "DELETE", `/topics/${id}/questions/${question}`);
  return { withdrawn: question };
}

const everyTwoSeconds = 2000;

async function linkComputer() {
  const daemon = connect();
  const asked = await daemon.call(accountLinkSchema, "POST", "/account");
  if (asked.status === "waiting") {
    const code = await qrcode.toString(asked.approveAt, { type: "terminal", small: true });
    console.log(
      `Open this address, sign in and approve this computer:\n${asked.approveAt}\n${code}`,
    );
  }
  for (;;) {
    const link = await daemon.call(accountLinkSchema, "GET", "/account");
    if (link.status === "linked") {
      return `Linked to ${link.email}. If that isn't your account, run the unlink command now.\nSign in at ${link.openAt} on any device to read its reviews.`;
    }
    if (link.status === "off") throw new SetupError("Nobody approved it in time. Run it again.");
    await pause(everyTwoSeconds);
  }
}

async function unlinkComputer() {
  await connect().call(z.undefined(), "DELETE", "/account");
  return "Unlinked. Its reviews stay in the account, and nobody reaches this computer now.";
}

const showLink = () => connect().call(accountLinkSchema, "GET", "/account");

interface Command {
  usage: string;
  run: (args: readonly string[]) => unknown;
}

export const commands: Readonly<Record<string, Command>> = {
  "daemon start": { usage: "[--host <host>] [--port <port>] [--data-dir <dir>]", run: start },
  "daemon install": { usage: "", run: install },
  "daemon uninstall": { usage: "", run: uninstall },
  guide: { usage: "[--topic <id|slug>]", run: printGuide },
  "project add": { usage: "[<folder>] [--name <name>]", run: addProject },
  "topic upsert": {
    usage:
      "(--topic <id|slug> | --slug <slug> [--project <id|name>]) [--title <title>] [--worktree <path>] [--branch <branch>] [--base <ref>] [--pr <number>] [--pr-url <url>] [--t3-thread <id>|--codex-thread <id>|--claude-session <id>|--orca-address <address>] [--why <one sentence: what was wrong> --now <one sentence: what is different>] [--asked <file with the person's request, in their own words>] [--after <slug of the review to read first>] [--draft, until an update without it]",
    run: upsertTopic,
  },
  "explainer set": {
    usage:
      "--topic <id|slug> --file <index.html, preferably styled like the product it explains> [--asset-dir <dir with its styles, fonts and images>] [--title <title>] [--kind explainer|walkthrough] [--by builder|reader]",
    run: setExplainer,
  },
  "claim add": {
    usage:
      "--topic <id|slug> (--title <title> --statement <text> [--id <id>] [--citations <json>] | --from-json <file>)",
    run: addClaim,
  },
  "claim remove": { usage: "<claimId> --topic <id|slug>", run: removes("claims") },
  "evidence add": { usage: "--topic <id|slug> --from-json <file>", run: addEvidence },
  "evidence remove": { usage: "<evidenceId> --topic <id|slug>", run: removes("evidence") },
  "groups set": {
    usage:
      "--topic <id|slug> --from-json <file with [{title, summary, quick: true when nothing in it changes how anything works, core: [paths], repeats: [paths], sections: [{title, summary, core: [paths], repeats: [paths]}], supporting: [paths of tests, docs and edits that only follow from another file], evidence: [ids]}]>",
    run: setGroups,
  },
  "groups show": { usage: "--topic <id|slug>", run: showGroups },
  "reviews reset": { usage: "--topic <id|slug>", run: resetReview },
  "decisions list": { usage: "--topic <id|slug>", run: listDecisions },
  "comments check": { usage: "[--topic <id|slug>]", run: checkComments },
  "comments reply": {
    usage: "<commentId> [--topic <id|slug>] [--body <text>] [--done]",
    run: replyToComment,
  },
  "questions ask": {
    usage:
      "--question <text> --answer <text> --answer <text> [up to four] --recommend <one of them> [--topic <id|slug>]",
    run: askReviewer,
  },
  "questions withdraw": { usage: "<questionId> [--topic <id|slug>]", run: withdrawQuestion },
  link: { usage: "", run: linkComputer },
  unlink: { usage: "", run: unlinkComputer },
  account: { usage: "", run: showLink },
};
