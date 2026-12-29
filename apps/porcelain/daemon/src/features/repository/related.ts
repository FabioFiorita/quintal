import { posix } from "node:path";
import {
  type ChangedFile,
  type FileChange,
  type Grouping,
  type MadeGroups,
  type NewGroup,
  type SetChangeGroups,
  type Topic,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { changedFiles, editedLines, rangeOf, type ChangeRange } from "../../git/changes.ts";
import { supportKind } from "../../git/supporting.ts";
import { requireOwnBranch, workspaceOf } from "../../git/workspace.ts";
import { joined } from "../../joined.ts";
import { lastKnownHead } from "../topics/head.ts";
import { knownRange } from "../topics/range.ts";
import { askForGroups } from "./ask-for-groups.ts";
import { editsOf } from "./edits.ts";
import { findSurprises } from "./surprises.ts";

const onlyOne = "groups";

const supportsByName = (path: string) => supportKind(path) !== null;
const isTest = (path: string) => supportKind(path) === "tests";

type Section = NonNullable<NewGroup["sections"]>[number];

function readingOrder(
  { title, summary, evidence }: NewGroup,
  { core, repeats, sections, supporting }: Listed,
) {
  const isSupport = supporting ? isTest : supportsByName;
  const code = (paths: readonly string[]) => paths.filter((path) => !isSupport(path));
  const named = sections
    .map((section) => ({ ...section, core: code(section.core), repeats: code(section.repeats) }))
    .filter((section) => section.core.length + section.repeats.length > 0);
  const every = [{ core, repeats }, ...sections].flatMap((part) => [...part.core, ...part.repeats]);
  const own = code([...core, ...repeats]);
  const first = code(core);
  if (first.length === 0 && named.length === 0) first.push(...own.slice(0, 1));
  const isFirst = new Set(first);
  return {
    title,
    summary,
    core: [...first, ...named.flatMap((section) => section.core)],
    repeats: [
      ...own.filter((path) => !isFirst.has(path)),
      ...named.flatMap((section) => section.repeats),
    ],
    sections: named,
    supporting: [...(supporting ?? []), ...every.filter(isSupport)],
    evidence,
  };
}

interface Listed extends Pick<Section, "core" | "repeats"> {
  readonly sections: readonly Section[];
  readonly supporting: string[] | undefined;
}

const codeIn = ({ core, repeats }: Pick<Section, "core" | "repeats">) =>
  core.length + repeats.length;

function fitToFiles(
  files: readonly Pick<FileChange, "path" | "oldPath">[],
  groups: readonly NewGroup[],
) {
  const named = new Map([
    ...files.flatMap(({ path, oldPath }) => (oldPath ? [[oldPath, path] as const] : [])),
    ...files.map(({ path }) => [path, path] as const),
  ]);
  const waiting = new Set(files.map(({ path }) => path));
  const ignored = new Set<string>();
  const take = (paths: readonly string[]) =>
    paths.flatMap((given) => {
      const path = named.get(posix.normalize(given));
      if (path === undefined) ignored.add(given);
      return path !== undefined && waiting.delete(path) ? [path] : [];
    });
  const takeEach = (part: "core" | "repeats") =>
    groups.map((group) => ({
      sections: (group.sections ?? []).map((section) => take(section[part])),
      own: take(group[part]),
    }));
  const cores = takeEach("core");
  const supports = groups.map(({ supporting }) => supporting && take(supporting));
  const repeats = takeEach("repeats");
  const fitted = groups
    .map((group, index) =>
      readingOrder(group, {
        core: cores[index]!.own,
        repeats: repeats[index]!.own,
        sections: (group.sections ?? []).map((section, at) => ({
          ...section,
          core: cores[index]!.sections[at]!,
          repeats: repeats[index]!.sections[at]!,
        })),
        supporting: supports[index],
      }),
    )
    .filter((group) => codeIn(group) + group.supporting.length > 0)
    .sort((a, b) => Number(codeIn(a) === 0) - Number(codeIn(b) === 0));
  return { groups: fitted, other: [...waiting], ignored: [...ignored] };
}

export async function topicRange(context: DaemonContext, topic: Topic) {
  const workspace = workspaceOf(context.store.project(topic.projectId), topic);
  return rangeOf(workspace, topic, knownRange(context, topic.id));
}

const madeFor = ({ baseSha, headSha }: MadeGroups, range: ChangeRange) =>
  baseSha === range.baseSha && headSha === range.headSha;

export async function sortedChanges(context: DaemonContext, topic: Topic, files: ChangedFile[]) {
  const made = context.store.madeGroups.find(topic.id, onlyOne);
  if (!made) return { files, related: null };
  const { groups, other } = fitToFiles(files, made.groups);
  const support = new Set(groups.flatMap(({ supporting }) => supporting));
  const ungrouped = new Set(other);
  return {
    files: files.map((file) =>
      ungrouped.has(file.path) ? file : { ...file, supporting: support.has(file.path) },
    ),
    related: {
      groups: groups.map(({ supporting, repeats, ...group }) => ({
        ...group,
        repeats: [...repeats, ...supporting],
      })),
      other,
      madeBy: made.madeBy,
      story: made.story,
      surprises: made.surprises,
      current: madeFor(made, await topicRange(context, topic)),
    },
  };
}

function groupingOf(
  { groups, other, ignored }: ReturnType<typeof fitToFiles>,
  problem: Grouping["problem"] = null,
): Grouping {
  const sizes = groups.map(({ title, supporting, sections, ...group }) => ({
    title,
    files: codeIn(group) + supporting.length,
    supporting: supporting.length,
    sections: sections.map((section) => ({ title: section.title, files: codeIn(section) })),
  }));
  return { groups: sizes, other, ignored, problem };
}

function keep(
  { store }: DaemonContext,
  topicId: string,
  range: ChangeRange,
  files: readonly FileChange[],
  { groups, madeBy, story, surprises }: Omit<MadeGroups, "baseSha" | "headSha">,
) {
  const fitted = fitToFiles(files, groups);
  if (fitted.groups.length === 0) return undefined;
  const { baseSha, headSha } = range;
  store.changeTopic(topicId, () =>
    store.madeGroups.save(topicId, onlyOne, 0, {
      baseSha,
      headSha,
      madeBy,
      story,
      surprises,
      groups: fitted.groups,
    }),
  );
  return groupingOf(fitted);
}

export async function setGroups(
  context: DaemonContext,
  topicId: string,
  { groups }: SetChangeGroups,
) {
  const range = await topicRange(context, await lastKnownHead(context, topicId));
  const files = await changedFiles(range);
  const made = { groups, madeBy: null, story: null, surprises: null };
  const kept = keep(context, topicId, range, files, made);
  if (!kept) throw new DaemonError("invalid_input", "Git lists none of these files as changed.");
  return kept;
}

async function group(context: DaemonContext, topicId: string, again: boolean): Promise<Grouping> {
  const topic = await lastKnownHead(context, topicId);
  const range = await topicRange(context, topic);
  const files = await changedFiles(range);
  const made = context.store.madeGroups.find(topicId, onlyOne);
  if (made && madeFor(made, range) && !again) return groupingOf(fitToFiles(files, made.groups));
  const nothing = fitToFiles(files, []);
  if (files.length === 0) return groupingOf(nothing);
  await requireOwnBranch(topic);
  const lines = await editedLines(range);
  const edits = editsOf(files, lines);
  const evidence = context.store.evidence.list(topicId);
  const [{ made: answered, problem }, surprises] = await Promise.all([
    askForGroups(context, topic, range, edits, evidence),
    findSurprises(context, topic, range, files, lines),
  ]);
  if (!answered) return groupingOf(nothing, problem);
  const sent = context.store.madeGroups.find(topicId, onlyOne);
  if (sent && madeFor(sent, range) && !again) return groupingOf(fitToFiles(files, sent.groups));
  const kept = keep(context, topicId, range, files, { ...answered, surprises });
  return kept ?? groupingOf(nothing, "checker_unavailable");
}

async function groupLatest(
  context: DaemonContext,
  topicId: string,
  again: boolean,
): Promise<Grouping> {
  const { headSha } = await lastKnownHead(context, topicId);
  const grouping = await group(context, topicId, again);
  const hasMoved = context.store.topic(topicId).headSha !== headSha;
  return hasMoved ? groupLatest(context, topicId, false) : grouping;
}

export const groupTopic = (context: DaemonContext, topicId: string, again: boolean) =>
  joined(context.store, `group ${topicId}`, () => groupLatest(context, topicId, again));

export const groupInBackground = (context: DaemonContext, topicId: string) =>
  void groupTopic(context, topicId, false).catch((error: unknown) =>
    console.error("The changes weren't grouped", error),
  );

export async function followCommits(context: DaemonContext, topicId: string) {
  const { draft } = await lastKnownHead(context, topicId);
  if (!draft && context.store.madeGroups.find(topicId, onlyOne))
    groupInBackground(context, topicId);
}
