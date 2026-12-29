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
import qrcode from "qrcode";
import { z } from "zod";
import { openBox } from "./box.ts";
import { breakChange } from "./break.ts";
import { agentNamed, callingAgent } from "./calling-agent.ts";
import { cliCommand, connectUrl, openDataDir, SetupError } from "../config.ts";
import { pause } from "../scheduler.ts";
import { startDaemon } from "../start.ts";
import { connect } from "./client.ts";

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

function storyFrom({ why, now }: { why?: string | undefined; now?: string | undefined }) {
  if (why === undefined && now === undefined) return undefined;
  return { why: needed(why, "--why"), now: needed(now, "--now") };
}

async function upsertTopic(args: readonly string[]) {
  const { values } = parsed(args, {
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
    summary: text,
    why: text,
    now: text,
    asked: text,
    after: text,
    draft: { type: "boolean", default: false },
  });
  const daemon = connect();
  const slug = needed(values.slug, "--slug");
  const { projects } = await daemon.call(projectsSchema, "GET", "/projects");
  const named = projects.find(({ id, name }) => [id, name].includes(values.project ?? ""));
  const here = path(values.worktree) ?? process.cwd();
  const madeHere = { name: values.project, repoPath: here };
  const { id: projectId } =
    named ?? (await daemon.call(projectSchema, "POST", "/projects", madeHere));
  const { topics } = await daemon.call(topicsSchema, "GET", "/topics");
  const known = topics.find((topic) => topic.projectId === projectId && topic.slug === slug);
  const startsHere = !named && !known && values.branch === undefined;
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
    summary: values.summary,
    story: storyFrom(values),
    after: values.after === undefined ? undefined : (await daemon.topic(values.after)).id,
    draft: values.draft,
    asked: values.asked === undefined ? undefined : readFileSync(values.asked, "utf8"),
    worktreePath: startsHere ? here : path(values.worktree),
    branch: values.branch,
    baseRef: values.base,
    prNumber: values.pr === undefined ? undefined : Number(values.pr),
    prUrl: values["pr-url"],
    agentTarget: agent ?? (alreadyKnown ? undefined : callingAgent(process.env)),
  });
  const topic = await daemon.call(topicSchema, "POST", "/topics", body);
  const check = `${cliCommand(openDataDir(process.env.PORCELAIN_DATA_DIR))} comments check --topic ${topic.id}`;
  return { ...topic, next: `When the reviewer asks you to check Porcelain, run: ${check}` };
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
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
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
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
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
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
  return daemon.call(evidenceListSchema, "POST", `/topics/${id}/evidence`, body);
}

async function setGroups(args: readonly string[]) {
  const { values } = parsed(args, { topic: text, "from-json": text });
  const file = needed(values["from-json"], "--from-json");
  const body = setChangeGroupsSchema.parse(listFrom(file, "groups"));
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
  return daemon.call(groupingSchema, "PUT", `/topics/${id}/changes/groups`, body);
}

async function generateGroups(args: readonly string[]) {
  const { values } = parsed(args, { topic: text, again: { type: "boolean", default: false } });
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
  const { again } = values;
  return daemon.call(groupingSchema, "POST", `/topics/${id}/changes/groups`, { again });
}

async function showGroups(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
  const { files, related } = await daemon.call(changesSchema, "GET", `/topics/${id}/changes`);
  if (related === null) return { groups: [], other: files.map(({ path: file }) => file) };
  const supports = new Set(files.filter((file) => file.supporting).map((file) => file.path));
  const groups = related.groups.map(({ core, repeats, sections, evidence, ...group }) => {
    const named = new Set(sections.flatMap((section) => [...section.core, ...section.repeats]));
    const supporting = [...core, ...repeats].filter((file) => supports.has(file));
    const own = (file: string) => !named.has(file) && !supports.has(file);
    return {
      ...group,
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

async function tryBreaks(args: readonly string[]) {
  const { values } = parsed(args, { topic: text, run: text });
  const daemon = connect();
  const topic = await topicHere(daemon, values.topic);
  const command = needed(values.run, "--run");
  const runTests = await openBox(topic.worktreePath ?? process.cwd(), command);
  return breakChange(daemon, topic, command, runTests);
}

async function resetReview(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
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
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
  const removed = needed(positionals[0], "The id to remove");
  await daemon.call(z.undefined(), "DELETE", `/topics/${id}/${part}/${removed}`);
  return { removed };
};

async function listDecisions(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const daemon = connect();
  const { id } = await daemon.topic(needed(values.topic, "--topic"));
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

async function topicHere(daemon: ReturnType<typeof connect>, named: string | undefined) {
  if (named !== undefined) return daemon.topic(named);
  const { topics } = await daemon.call(topicsSchema, "GET", "/topics");
  const here = `${process.cwd()}${sep}`;
  const found = topics.filter(
    ({ status, worktreePath }) =>
      status !== "closed" && worktreePath !== null && here.startsWith(`${worktreePath}${sep}`),
  );
  if (found.length === 1 && found[0]) return found[0];
  const choices = (found.length > 0 ? found : topics).map(({ id, title }) => `${id} ${title}`);
  throw new SetupError(["Say which topic with --topic:", ...choices].join("\n"));
}

async function checkComments(args: readonly string[]) {
  const { values } = parsed(args, { topic: text });
  const daemon = connect();
  const { id, title } = await topicHere(daemon, values.topic);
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
  const daemon = connect();
  const { id } = await topicHere(daemon, values.topic);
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
  const daemon = connect();
  const { id } = await topicHere(daemon, values.topic);
  return daemon.call(commentSchema, "POST", `/topics/${id}/questions`, body);
}

async function withdrawQuestion(args: readonly string[]) {
  const { values, positionals } = parsed(args, { topic: text });
  const daemon = connect();
  const { id } = await topicHere(daemon, values.topic);
  const question = needed(positionals[0], "The question's id");
  await daemon.call(z.unknown(), "DELETE", `/topics/${id}/questions/${question}`);
  return { withdrawn: question };
}

function showToken() {
  const { url, token } = connect();
  return { token, url, connectUrl: connectUrl(url, token) };
}

async function showCode() {
  const { url, token } = connect();
  const code = await qrcode.toString(connectUrl(url, token), { type: "terminal", small: true });
  const { hostname } = new URL(url);
  const reach = ["127.0.0.1", "localhost"].includes(hostname)
    ? "Only this machine can open this address. Start the daemon with --host and its Tailscale address first."
    : "Scan it in Porcelain on a phone or tablet that is on the same Tailscale network.";
  return `${code}\n${url}\n${reach}`;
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
      return `Linked to ${link.email}. If that isn't your account, run the unlink command now.\nSign in at ${link.openAt} on any device to open this computer.`;
    }
    if (link.status === "off") throw new SetupError("Nobody approved it in time. Run it again.");
    await pause(everyTwoSeconds);
  }
}

async function unlinkComputer() {
  await connect().call(z.undefined(), "DELETE", "/account");
  return "Unlinked. Nobody reaches this computer through the account now.";
}

const showLink = () => connect().call(accountLinkSchema, "GET", "/account");

interface Command {
  usage: string;
  run: (args: readonly string[]) => unknown;
}

export const commands: Readonly<Record<string, Command>> = {
  "daemon start": { usage: "[--host <host>] [--port 4920] [--data-dir <dir>]", run: start },
  "topic upsert": {
    usage:
      "--slug <slug> [--title <title>] [--project <id|name>] [--worktree <path>] [--branch <branch>] [--base <ref>] [--pr <number>] [--pr-url <url>] [--t3-thread <id>|--codex-thread <id>|--claude-session <id>|--orca-address <address>] [--why <one sentence: what was wrong> --now <one sentence: what is different>] [--asked <file with the person's request, in their own words>] [--after <slug of the review to read first>] [--draft, until an update without it] [--summary <notes for whoever groups the files>]",
    run: upsertTopic,
  },
  "explainer set": {
    usage:
      "--topic <id|slug> --file <index.html> [--asset-dir <dir>] [--title <title>] [--kind explainer|walkthrough] [--by builder|reader]",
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
      "--topic <id|slug> --from-json <file with [{title, summary, core: [paths], repeats: [paths], sections: [{title, summary, core: [paths], repeats: [paths]}], supporting: [paths of tests, docs and edits that only follow from another file], evidence: [ids]}]>",
    run: setGroups,
  },
  "groups show": { usage: "--topic <id|slug>", run: showGroups },
  "groups generate": { usage: "--topic <id|slug> [--again]", run: generateGroups },
  break: {
    usage: '[--topic <id|slug>] --run "<command that runs the related tests>"',
    run: tryBreaks,
  },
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
  phone: { usage: "", run: showCode },
  token: { usage: "", run: showToken },
};
