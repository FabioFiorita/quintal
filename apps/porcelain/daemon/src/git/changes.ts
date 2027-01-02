import {
  linesOf,
  type ChangedFile,
  type FileChange,
  type FileDiff,
  type ReviewedRange,
} from "@porcelain/contracts";
import { filesIn } from "@porcelain/contracts/rules";
import { DaemonError } from "../errors.ts";
import { bytesAt, bytesIn, fingerprintOnDisk, isBinary, textNamedBy, textStored } from "./files.ts";
import { git, nulSeparated } from "./git.ts";
import { checkedPath } from "./paths.ts";
import { supportKind } from "./supporting.ts";
import { mergeBase, resolveRef, type Workspace } from "./workspace.ts";

const diffOptions = [
  "-M",
  "--no-ext-diff",
  "--no-textconv",
  "--no-color",
  "--src-prefix=a/",
  "--dst-prefix=b/",
];
export const patchLimit = 4 * 1024 * 1024;

const statusOf: Record<string, FileChange["status"]> = {
  A: "added",
  C: "added",
  D: "deleted",
  R: "renamed",
};

interface Blobs {
  before: string;
  after: string;
}

function takeStatuses(fields: string[]) {
  const files: (Pick<FileChange, "path" | "oldPath" | "status"> & Blobs)[] = [];
  while (fields[0]?.startsWith(":")) {
    const [letters = "", after = "", before = ""] = fields.shift()!.split(" ").toReversed();
    const letter = letters.charAt(0);
    const first = fields.shift() ?? "";
    const moved = letter === "R" || letter === "C";
    const path = moved ? (fields.shift() ?? "") : first;
    files.push({
      path,
      oldPath: letter === "R" ? first : null,
      status: statusOf[letter] ?? "modified",
      before,
      after,
    });
  }
  return files;
}

function takeCounts(fields: string[]) {
  const counts = new Map<string, Pick<FileChange, "additions" | "deletions" | "binary">>();
  while (fields.length > 0) {
    const [additions = "", deletions = "", ...path] = fields.shift()!.split("\t");
    const name = path.join("\t") || (fields.splice(0, 2)[1] ?? "");
    counts.set(name, {
      additions: Number(additions) || 0,
      deletions: Number(deletions) || 0,
      binary: additions === "-",
    });
  }
  return counts;
}

const noLines = { additions: 0, deletions: 0, binary: false };

export const changesFormat = ["--raw", "--numstat", "--no-abbrev", "-z", ...diffOptions];

export function parseChanges(output: string) {
  const patchStart = output.indexOf("\0\0");
  const fields = nulSeparated(patchStart < 0 ? output : output.slice(0, patchStart));
  const statuses = takeStatuses(fields);
  const counts = takeCounts(fields);
  return {
    changes: statuses.map(({ path, oldPath, status, before, after }) => ({
      file: { path, oldPath, status, ...(counts.get(path) ?? noLines) },
      blobs: { before, after },
    })),
    patch: patchStart < 0 ? "" : output.slice(patchStart + 2),
  };
}

const unstored: Blobs = { before: "0".repeat(40), after: "0".repeat(40) };
const notStored = /^0+$/;

async function untrackedFiles(workspace: Workspace, only?: string): Promise<FileChange[]> {
  if (workspace.commit !== null) return [];
  const paths = nulSeparated(
    await git(workspace.root, [
      "ls-files",
      "-z",
      "--others",
      "--exclude-standard",
      ...(only === undefined ? [] : ["--", only]),
    ]),
  );
  return Promise.all(
    paths
      .filter((path) => (only === undefined ? !path.endsWith("/") : path === only))
      .map(async (path) => {
        const bytes = await textOrNull(bytesIn(workspace, path));
        const binary = bytes === null || isBinary(bytes);
        return {
          path,
          oldPath: null,
          status: "untracked" as const,
          additions: binary ? 0 : linesOf(bytes.toString("utf8")).length,
          deletions: 0,
          binary,
        };
      }),
  );
}

async function textOrNull(bytes: Promise<Buffer>) {
  try {
    return await bytes;
  } catch (error) {
    if (error instanceof DaemonError && error.code !== "git_failed") return null;
    throw error;
  }
}

export interface ChangeRange {
  workspace: Workspace;
  baseSha: string;
  headSha: string;
}

export async function rangeOf(
  workspace: Workspace,
  { baseRef, headSha }: { baseRef: string; headSha: string },
  known: ReviewedRange | undefined,
): Promise<ChangeRange> {
  const { root } = workspace;
  if (known?.merged) return { workspace, baseSha: known.baseSha, headSha };
  const base = await resolveRef(root, baseRef, known?.baseSha);
  return { workspace, baseSha: await mergeBase(root, base, headSha), headSha };
}

const endsOf = ({ workspace, baseSha }: ChangeRange) =>
  workspace.commit === null ? [baseSha] : [baseSha, workspace.commit];

const everyChange = async (range: ChangeRange) =>
  parseChanges(await git(range.workspace.root, ["diff", ...changesFormat, ...endsOf(range), "--"]))
    .changes;

async function changeIn(range: ChangeRange, paths: readonly string[], path: string) {
  const args = ["diff", ...changesFormat, "--patch", ...endsOf(range), "--", ...paths];
  const { changes, patch } = parseChanges(await git(range.workspace.root, args));
  const change = changes.find(({ file }) => file.path === path);
  return change && { ...change, patch };
}

async function blobNow(range: ChangeRange, path: string, { after }: Blobs) {
  return notStored.test(after) ? fingerprintOnDisk(range.workspace.root, path) : after;
}

export async function changedPaths({ workspace, baseSha }: ChangeRange) {
  const { root, commit } = workspace;
  const ends = commit === null ? [baseSha] : [baseSha, commit];
  const [changed, untracked] = await Promise.all([
    git(root, ["diff", "--name-only", "-z", "--no-renames", "--no-ext-diff", ...ends, "--"]),
    commit === null ? git(root, ["ls-files", "-z", "--others", "--exclude-standard"]) : "",
  ]);
  return [...nulSeparated(changed), ...nulSeparated(untracked)];
}

const fingerprintOf = (before: string, now: string) => `${before.slice(0, 16)}-${now.slice(0, 32)}`;

export async function changedFiles(range: ChangeRange): Promise<ChangedFile[]> {
  const [tracked, untracked] = await Promise.all([
    everyChange(range),
    untrackedFiles(range.workspace),
  ]);
  const files = await Promise.all(
    [...tracked, ...untracked.map((file) => ({ file, blobs: unstored }))].map(
      async ({ file, blobs }) => {
        const { path } = file;
        const now = await blobNow(range, path, blobs);
        const kind = supportKind(path);
        return {
          ...file,
          reviewed: false,
          returned: false,
          supportKind: kind,
          supporting: kind !== null,
          fingerprint: fingerprintOf(blobs.before, now),
        };
      },
    ),
  );
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}

interface Fingerprinted {
  file: FileChange;
  fingerprint: string;
}

async function untrackedChange({ workspace }: ChangeRange, path: string) {
  const [file] = await untrackedFiles(workspace, path);
  if (!file) return undefined;
  const args = ["diff", "--no-index", ...diffOptions, "--", "/dev/null", path];
  return { file, blobs: unstored, patch: await git(workspace.root, args, { differs: true }) };
}

async function trackedChange(range: ChangeRange, path: string) {
  const alone = await changeIn(range, [checkedPath(path)], path);
  if (alone?.file.status !== "added") return alone;
  const among = (await everyChange(range)).find(({ file }) => file.path === path);
  const oldPath = among?.file.oldPath;
  return oldPath ? changeIn(range, [oldPath, path], path) : alone;
}

async function changedFile(range: ChangeRange, path: string) {
  const change = (await trackedChange(range, path)) ?? (await untrackedChange(range, path));
  if (!change) return undefined;
  const { file, blobs, patch } = change;
  const fingerprint = fingerprintOf(blobs.before, await blobNow(range, path, blobs));
  return { file, fingerprint, patch };
}

export interface ReadBefore {
  from: NonNullable<FileDiff["since"]>["from"];
  fingerprint: string;
}

async function changedSince(
  { workspace: { root, commit } }: ChangeRange,
  { file: { path, status }, fingerprint }: Fingerprinted,
  read: ReadBefore | undefined,
): Promise<FileDiff["since"]> {
  const id = read && textNamedBy(read.fingerprint);
  const sameBase = read?.fingerprint.split("-")[0] === fingerprint.split("-")[0];
  if (!read || id === undefined || !sameBase || status === "deleted") return null;
  try {
    const before = await textStored(root, id);
    if (before === undefined) return null;
    const now = commit === null ? ["--", path] : [`${commit}:${path}`, "--"];
    const patch = await git(root, ["diff", ...diffOptions, id, ...now]);
    return patch.length > patchLimit ? null : { from: read.from, patch, before };
  } catch (error) {
    if (error instanceof DaemonError) return null;
    throw error;
  }
}

export async function fileDiff(
  range: ChangeRange,
  path: string,
  readBefore: (found: Fingerprinted) => ReadBefore | undefined = () => undefined,
): Promise<FileDiff> {
  const found = await changedFile(range, path);
  if (!found) throw new DaemonError("not_found");
  const { file, patch } = found;
  const { workspace, baseSha } = range;
  const isNew = file.status === "added" || file.status === "untracked";
  const nothing = { file, patch: "", before: null, after: null, since: null };
  if (file.binary) return { ...nothing, tooLarge: false };
  try {
    const [before, after, since] = await Promise.all([
      isNew ? null : bytesAt(workspace.root, baseSha, file.oldPath ?? path),
      file.status === "deleted" ? null : bytesIn(workspace, path),
      changedSince(range, found, readBefore(found)),
    ]);
    const tooLarge = patch.length > patchLimit;
    return {
      file,
      patch: tooLarge ? "" : patch,
      before: before && before.toString("utf8"),
      after: after && after.toString("utf8"),
      tooLarge,
      since: tooLarge ? null : since,
    };
  } catch (error) {
    if (!(error instanceof DaemonError) || error.code !== "file_too_large") throw error;
    return { ...nothing, tooLarge: true };
  }
}

const newName = /^(?:\+\+\+ b|--- a)\/(.+?)\t?$/gm;

export async function editedLines(range: ChangeRange) {
  const patch = await git(range.workspace.root, [
    "diff",
    "--unified=0",
    ...diffOptions,
    ...endsOf(range),
    "--",
  ]);
  return new Map(
    filesIn(patch).flatMap((source) => {
      const start = source.indexOf("\n@@");
      const path = [...source.slice(0, start).matchAll(newName)].at(-1)?.[1];
      if (start < 0 || path === undefined) return [];
      const lines = source.slice(start).split("\n");
      return [[path, lines.filter((line) => /^[+-]\s*\S/.test(line))] as const];
    }),
  );
}
