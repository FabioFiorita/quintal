import {
  linesOf,
  losesTests,
  type ChangedFile,
  type ChangeScope,
  type FileChange,
  type FileDiff,
} from "@porcelain/contracts";
import { filesIn } from "@porcelain/contracts/rules";
import { DaemonError } from "../errors.ts";
import { bytesAt, bytesIn, fingerprintOnDisk, isBinary } from "./files.ts";
import { git, nulSeparated } from "./git.ts";
import { checkedPath } from "./paths.ts";
import { supportKind } from "./supporting.ts";
import { mergeBase, type Workspace } from "./workspace.ts";

export const diffOptions = [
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

function parseStatuses(output: string) {
  const fields = nulSeparated(output);
  const files: (Pick<FileChange, "path" | "oldPath" | "status"> & Blobs)[] = [];
  while (fields.length > 0) {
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

function parseCounts(output: string) {
  const counts = new Map<string, Pick<FileChange, "additions" | "deletions" | "binary">>();
  const fields = output.split("\0");
  while (fields.length > 0) {
    const [additions = "", deletions = "", path] = fields.shift()!.split("\t");
    if (path === undefined) continue;
    const name = path === "" ? (fields.splice(0, 2)[1] ?? "") : path;
    counts.set(name, {
      additions: Number(additions) || 0,
      deletions: Number(deletions) || 0,
      binary: additions === "-",
    });
  }
  return counts;
}

const noLines = { additions: 0, deletions: 0, binary: false };

export function joinChanges(statuses: string, counts: string): FileChange[] {
  const countsOf = parseCounts(counts);
  return parseStatuses(statuses).map(({ path, oldPath, status }) => ({
    path,
    oldPath,
    status,
    ...(countsOf.get(path) ?? noLines),
  }));
}

const unstored: Blobs = { before: "0".repeat(40), after: "0".repeat(40) };
const notStored = /^0+$/;

async function fingerprintOf({ root }: Workspace, path: string, { before, after }: Blobs) {
  const now = notStored.test(after) ? await fingerprintOnDisk(root, path) : after;
  return `${before.slice(0, 16)}-${now.slice(0, 32)}`;
}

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
  scope: ChangeScope,
): Promise<ChangeRange> {
  const baseSha = scope === "working" ? headSha : await mergeBase(workspace.root, baseRef, headSha);
  return { workspace, baseSha, headSha };
}

const endsOf = ({ workspace, baseSha }: ChangeRange) =>
  workspace.commit === null ? [baseSha] : [baseSha, workspace.commit];

const summaryOf = (
  range: ChangeRange,
  format: "--name-status" | "--numstat" | "--raw",
  paths: readonly string[] = [],
) =>
  git(range.workspace.root, [
    "diff",
    format,
    "-z",
    ...diffOptions,
    ...(format === "--raw" ? ["--no-abbrev"] : []),
    ...endsOf(range),
    "--",
    ...paths,
  ]);

export async function changedFiles(range: ChangeRange): Promise<ChangedFile[]> {
  const [raw, counts, untracked] = await Promise.all([
    summaryOf(range, "--raw"),
    summaryOf(range, "--numstat"),
    untrackedFiles(range.workspace),
  ]);
  const blobs = new Map(parseStatuses(raw).map((file) => [file.path, file]));
  const files = await Promise.all(
    [...joinChanges(raw, counts), ...untracked].map(async (file) => {
      const kind = supportKind(file.path);
      return {
        ...file,
        reviewed: false,
        supportKind: kind,
        supporting: kind !== null && !losesTests({ ...file, supportKind: kind }),
        fingerprint: await fingerprintOf(
          range.workspace,
          file.path,
          blobs.get(file.path) ?? unstored,
        ),
      };
    }),
  );
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}

async function changedFile(range: ChangeRange, path: string): Promise<FileChange | undefined> {
  const statusIn = async (paths: readonly string[]) =>
    parseStatuses(await summaryOf(range, "--name-status", paths)).find(
      (file) => file.path === path,
    );
  const alone = await statusIn([checkedPath(path)]);
  if (!alone) return (await untrackedFiles(range.workspace, path))[0];
  const { oldPath, status } = (alone.status === "added" && (await statusIn([]))) || alone;
  const paths = oldPath === null ? [path] : [oldPath, path];
  const counts = parseCounts(await summaryOf(range, "--numstat", paths)).get(path);
  return { path, oldPath, status, ...(counts ?? noLines) };
}

function patchOf(range: ChangeRange, { path, oldPath, status }: FileChange) {
  const { root } = range.workspace;
  if (status === "untracked") {
    const args = ["diff", "--no-index", ...diffOptions, "--", "/dev/null", path];
    return git(root, args, { differs: true });
  }
  const paths = oldPath === null ? [path] : [oldPath, path];
  return git(root, ["diff", ...diffOptions, ...endsOf(range), "--", ...paths]);
}

export async function fileDiff(range: ChangeRange, path: string): Promise<FileDiff> {
  const file = await changedFile(range, path);
  if (!file) throw new DaemonError("not_found");
  const { workspace, baseSha } = range;
  const isNew = file.status === "added" || file.status === "untracked";
  if (file.binary) return { file, patch: "", before: null, after: null, tooLarge: false };
  try {
    const [patch, before, after] = await Promise.all([
      patchOf(range, file),
      isNew ? null : bytesAt(workspace.root, baseSha, file.oldPath ?? path),
      file.status === "deleted" ? null : bytesIn(workspace, path),
    ]);
    const tooLarge = patch.length > patchLimit;
    return {
      file,
      patch: tooLarge ? "" : patch,
      before: before && before.toString("utf8"),
      after: after && after.toString("utf8"),
      tooLarge,
    };
  } catch (error) {
    if (!(error instanceof DaemonError) || error.code !== "file_too_large") throw error;
    return { file, patch: "", before: null, after: null, tooLarge: true };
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
