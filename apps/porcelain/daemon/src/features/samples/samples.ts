import { matchesGlob, posix } from "node:path";
import { linesOf, type Sample, type SamplesOfProject } from "@porcelain/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { readText, treePaths } from "../../git/files.ts";
import { supportKind } from "../../git/supporting.ts";
import { resolveRef, type Workspace } from "../../git/workspace.ts";
import { joined, runningNow } from "../../joined.ts";
import { mainFolders } from "./folders.ts";
import { answerSchema, promptFor, type Answered } from "./prompt.ts";

const samplesShown = 6;
const areasShown = 8;
const linesShown = 8;

const codeIn = async (workspace: Workspace) =>
  (await treePaths(workspace)).filter((path) => supportKind(path) === null);

async function linesQuoted(workspace: Workspace, { path, first, last, opening }: Answered) {
  const said = spaced(opening);
  if (said === "" || last < first) return undefined;
  try {
    const lines = linesOf((await readText(workspace, path)).content);
    const [startLine] = lines
      .flatMap((line, index) => (spaced(line) === said ? [index + 1] : []))
      .sort((a, b) => Math.abs(a - first) - Math.abs(b - first));
    if (startLine === undefined) return undefined;
    const endLine = Math.min(lines.length, startLine + last - first);
    const shown = lines.slice(startLine - 1, Math.min(endLine, startLine - 1 + linesShown));
    return { startLine, endLine, opening: shown.join("\n") };
  } catch (error) {
    if (error instanceof DaemonError) return undefined;
    throw error;
  }
}

function matching(code: readonly string[], patterns: readonly string[]) {
  const wanted = patterns.map((pattern) => posix.normalize(pattern));
  return code.filter((path) => wanted.some((one) => one === path || matchesGlob(path, one)));
}

async function confirmed(
  workspace: Workspace,
  code: readonly string[],
  answered: Answered,
): Promise<Sample | undefined> {
  const given = { ...answered, path: posix.normalize(answered.path) };
  const part = spaced(given.part).slice(0, 200);
  if (part === "" || !code.includes(given.path)) return undefined;
  const lines = await linesQuoted(workspace, given);
  if (!lines) return undefined;
  const how = new Map(
    given.different.map((one) => [posix.normalize(one.path), spaced(one.how).slice(0, 300)]),
  );
  const others = new Set(matching(code, given.except));
  const alike = matching(code, [...given.like, ...how.keys()]).filter(
    (path) => path !== given.path && (how.has(path) || !others.has(path)),
  );
  return {
    part,
    text: spaced(given.text).slice(0, 300),
    path: given.path,
    ...lines,
    alike: alike.map((path) => ({ path, differs: how.get(path) || null })),
  };
}

export async function confirmedIn(
  workspace: Workspace,
  code: readonly string[],
  answered: readonly Answered[],
) {
  const read = answered.slice(0, samplesShown).map((given) => confirmed(workspace, code, given));
  return (await Promise.all(read)).filter((sample) => sample !== undefined);
}

async function look({ store, askChecker, now }: DaemonContext, projectId: string, area: string) {
  const { name, repoPath: root, claudeAccount } = store.project(projectId);
  const headSha = await resolveRef(root, "HEAD");
  const workspace = { root, commit: headSha };
  const code = await codeIn(workspace);
  const { checkedBy, value, problem, silentAccount } = await askChecker({
    root,
    prompt: promptFor(name, area, code),
    schema: answerSchema,
    account: claudeAccount,
  });
  if (!value) return { problem, silentAccount };
  store.saveSamples(projectId, {
    area,
    headSha,
    madeBy: checkedBy,
    lookedAt: now(),
    samples: await confirmedIn(workspace, code, value.samples),
    areas: value.areas
      .map((one) => spaced(one).slice(0, 200))
      .filter(Boolean)
      .slice(0, areasShown),
  });
  return { problem };
}

const readingIn = (projectId: string) => `samples ${projectId} `;

export async function lookAtProject(context: DaemonContext, projectId: string, area: string) {
  try {
    return await joined(context.store, readingIn(projectId) + area, () =>
      look(context, projectId, area),
    );
  } finally {
    context.store.touchProject(projectId);
  }
}

export async function samplesOf(
  { store }: DaemonContext,
  projectId: string,
): Promise<SamplesOfProject> {
  const { repoPath: root } = store.project(projectId);
  const headSha = await resolveRef(root, "HEAD");
  const folders = mainFolders(await codeIn({ root, commit: headSha }));
  return {
    headSha,
    folders: folders.map(({ path }) => path),
    sizes: Object.fromEntries(folders.map(({ path, files }) => [path, files])),
    looks: store.samples(projectId),
    reading: runningNow(store)
      .filter((key) => key.startsWith(readingIn(projectId)))
      .map((key) => key.slice(readingIn(projectId).length)),
  };
}

export function sampledFile(
  { store }: DaemonContext,
  projectId: string,
  { area, path }: { area: string; path: string },
) {
  const { repoPath: root } = store.project(projectId);
  const shown = store.samples(projectId).find((one) => one.area === area);
  const isShown = shown?.samples.some(
    (sample) => sample.path === path || sample.alike.some((other) => other.path === path),
  );
  if (!shown || !isShown) throw new DaemonError("not_found");
  return readText({ root, commit: shown.headSha }, path);
}
