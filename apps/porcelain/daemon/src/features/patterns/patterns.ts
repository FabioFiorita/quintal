import type {
  CheckerProblem,
  FindPatterns,
  PatternsOfProject,
  Places,
  Reading,
} from "@porcelain/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { readText, treePaths } from "../../git/files.ts";
import { supportKind } from "../../git/supporting.ts";
import { resolveRef, type Workspace } from "../../git/workspace.ts";
import { joined, runningNow, tracked } from "../../joined.ts";
import { confirmPatterns, matching } from "./confirm.ts";
import { mainFolders } from "./folders.ts";
import {
  checkedAnswerSchema,
  checkPrompt,
  placesAnswerSchema,
  placesPrompt,
  sortedAnswerSchema,
  sortPrompt,
} from "./prompts.ts";

interface Failed {
  problem: CheckerProblem;
  silentFolder?: string | undefined;
}

const failures = new WeakMap<object, Map<string, Failed>>();

function failuresIn(store: object) {
  const known = failures.get(store) ?? new Map<string, Failed>();
  failures.set(store, known);
  return known;
}

const workIn = (projectId: string) => `patterns ${projectId} `;
const areaIn = (projectId: string, key: string) => key.slice(workIn(projectId).length) || null;

const codeIn = async (workspace: Workspace) =>
  (await treePaths(workspace)).filter((path) => supportKind(path) === null);

export async function lastCommit({ store }: DaemonContext, projectId: string) {
  const root = store.project(projectId).repoPath;
  return { root, commit: await resolveRef(root, "HEAD") };
}

const longReading = 20 * 60_000;

async function findPlaces(
  context: DaemonContext,
  projectId: string,
  { language }: FindPatterns,
): Promise<Failed | undefined> {
  const { store, askChecker, now } = context;
  const workspace = await lastCommit(context, projectId);
  const code = await codeIn(workspace);
  const { checkedBy, value, problem, silentFolder } = await askChecker({
    root: workspace.root,
    prompt: placesPrompt(code, language),
    schema: placesAnswerSchema,
    opensFiles: false,
    project: store.project(projectId),
  });
  if (!value) return { problem, silentFolder };
  const parts = new Map<string, Places["parts"][number]>();
  for (const { part, folder, name, ...globs } of value.places) {
    const files = matching(code, globs).length;
    const at = folder.replace(/^\.?\/+|\/+$/g, "") || ".";
    const isThere = at === "." || code.some((path) => path.startsWith(`${at}/`));
    const [title, kind] = [spaced(part).slice(0, 200), spaced(name).slice(0, 200)];
    if (files < 2 || !isThere || title === "" || kind === "") continue;
    const known = parts.get(at) ?? { name: title, folder: at, kinds: [] };
    parts.set(at, { ...known, kinds: [...known.kinds, { name: kind, files }] });
  }
  store.savePlaces(projectId, {
    headSha: workspace.commit,
    madeBy: checkedBy,
    foundAt: now(),
    parts: [...parts.values()],
  });
  return undefined;
}

async function readArea(
  context: DaemonContext,
  projectId: string,
  area: string,
  { language }: FindPatterns,
): Promise<Failed | undefined> {
  const { store, askChecker, now } = context;
  const workspace = await lastCommit(context, projectId);
  const { root, commit } = workspace;
  const asked = { root, project: store.project(projectId), timeout: longReading };
  const sorted = await askChecker({
    ...asked,
    prompt: sortPrompt(area, language),
    schema: sortedAnswerSchema,
  });
  if (!sorted.value) return sorted;
  const { kinds } = sorted.value;
  const checked =
    kinds.length === 0
      ? { ...sorted, value: { kinds: [] } }
      : await askChecker({
          ...asked,
          prompt: checkPrompt(area, kinds, language),
          schema: checkedAnswerSchema,
        });
  if (!checked.value) return checked;
  store.saveReading(projectId, {
    area,
    headSha: commit,
    madeBy: checked.checkedBy,
    readAt: now(),
    patterns: await confirmPatterns(workspace, await codeIn(workspace), checked.value.kinds),
  });
  return undefined;
}

export const listingFailed = ({ store }: DaemonContext, projectId: string) =>
  failuresIn(store).has(workIn(projectId));

export function findPatterns(context: DaemonContext, projectId: string, asked: FindPatterns) {
  const { store } = context;
  const { area } = asked;
  store.project(projectId);
  const key = workIn(projectId) + (area ?? "");
  const failed = failuresIn(store);
  if (runningNow(store).includes(key)) return;
  const reading = joined(store, key, async () => {
    failed.delete(key);
    const problem = await (
      area === undefined
        ? findPlaces(context, projectId, asked)
        : readArea(context, projectId, area, asked)
    ).catch((error: unknown): Failed => {
      console.error("The patterns weren't read", error);
      return { problem: "checker_unavailable" };
    });
    if (problem) failed.set(key, problem);
  }).finally(() => store.touchProject(projectId));
  void tracked(store, reading);
  store.touchProject(projectId);
}

export async function patternsOf(
  context: DaemonContext,
  projectId: string,
): Promise<PatternsOfProject> {
  const { store } = context;
  const workspace = await lastCommit(context, projectId);
  const isHere = (key: string) => key.startsWith(workIn(projectId));
  return {
    headSha: workspace.commit,
    folders: mainFolders(await codeIn(workspace)),
    places: store.places(projectId),
    readings: store.readings(projectId),
    working: runningNow(store)
      .filter(isHere)
      .map((key) => areaIn(projectId, key)),
    problems: [...failuresIn(store)]
      .filter(([key]) => isHere(key))
      .map(([key, failed]) => ({ area: areaIn(projectId, key), ...failed })),
  };
}

const filesNamed = ({ patterns }: Reading) =>
  patterns.flatMap(({ ways, proof }) => [
    ...proof,
    ...ways.flatMap(({ files, example }) => [example, ...files]),
  ]);

export function patternFile(
  { store }: DaemonContext,
  projectId: string,
  { area, path }: { area: string; path: string },
) {
  const { repoPath: root } = store.project(projectId);
  const reading = store.readings(projectId).find((one) => one.area === area);
  if (!reading || !filesNamed(reading).some((file) => file.path === path)) {
    throw new DaemonError("not_found");
  }
  return readText({ root, commit: reading.headSha }, path);
}
