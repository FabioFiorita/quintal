import type { ChangedFile, Grouping, SetChangeGroups, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { changedFiles, type ChangeRange } from "../../git/changes.ts";
import { lastKnownHead } from "../heads/head.ts";
import { topicRange } from "../heads/range.ts";
import { editedIn } from "./edited.ts";
import { namedFiles, fitToFiles, type Fitted } from "./fit.ts";
import { looksNow, lookInBackground, onlyOne } from "./look.ts";

async function editedInQuick(
  range: ChangeRange,
  files: readonly ChangedFile[],
  { groups }: Fitted,
) {
  const quick = new Set(
    groups.flatMap((group) => (group.quick ? [...namedFiles(group), ...group.supporting] : [])),
  );
  const edited = await editedIn(
    range,
    files.filter(({ path }) => quick.has(path)),
  );
  return { quick, edited };
}

export async function sortedChanges(
  context: DaemonContext,
  topic: Topic,
  range: ChangeRange,
  files: ChangedFile[],
) {
  const made = context.store.madeGroups.find(topic.id, onlyOne);
  if (!made) return { files, related: null };
  const fitted = fitToFiles(files, made.groups);
  const { groups, other } = fitted;
  const { quick, edited } = await editedInQuick(range, files, fitted);
  const support = new Set(groups.flatMap(({ supporting }) => supporting));
  const ungrouped = new Set(other);
  const supports = ({ path, supporting }: ChangedFile) =>
    ungrouped.has(path) ? supporting : quick.has(path) ? !edited.has(path) : support.has(path);
  const { baseSha, headSha } = await topicRange(context, topic);
  return {
    files: files.map((file) => ({ ...file, supporting: supports(file) })),
    related: {
      groups: groups.map(({ supporting, repeats, ...group }) => ({
        ...group,
        repeats: [...repeats, ...supporting],
      })),
      other,
      surprises: made.surprises,
      surprisesAt: made.surprisesAt,
      silentAccount: made.silentAccount,
      reading: looksNow(context, topic.id),
      current: made.baseSha === baseSha && made.headSha === headSha,
    },
  };
}

export async function setGroups(
  context: DaemonContext,
  topicId: string,
  { groups }: SetChangeGroups,
): Promise<Grouping> {
  const { store } = context;
  const topic = await lastKnownHead(context, topicId);
  const range = await topicRange(context, topic);
  const files = await changedFiles(range);
  const fitted = fitToFiles(files, groups);
  if (fitted.groups.length === 0) {
    throw new DaemonError("invalid_input", "Git lists none of these files as changed.");
  }
  const { edited } = await editedInQuick(range, files, fitted);
  const { baseSha, headSha } = range;
  store.changeTopic(topicId, () => {
    const { surprises = null, surprisesAt = null } = store.madeGroups.find(topicId, onlyOne) ?? {};
    store.madeGroups.save(topicId, onlyOne, 0, {
      baseSha,
      headSha,
      surprises,
      surprisesAt,
      groups: fitted.groups,
    });
  });
  lookInBackground(context, topicId);
  return {
    groups: fitted.groups.map(({ title, supporting, sections, ...group }) => ({
      title,
      files: namedFiles(group).length + supporting.length,
      supporting: supporting.length,
      sections: sections.map((section) => ({
        title: section.title,
        files: namedFiles(section).length,
      })),
    })),
    other: fitted.other,
    ignored: fitted.ignored,
    edited: [...edited],
  };
}
