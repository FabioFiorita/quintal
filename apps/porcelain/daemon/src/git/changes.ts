import {
  linesOf,
  losesTests,
  type ChangedFile,
  type FileChange,
  type FileDiff,
  type MoveProof,
  type ReviewedRange,
} from "@porcelain/contracts";
import { filesIn } from "@porcelain/contracts/rules";
import { DaemonError } from "../errors.ts";
import { bytesAt, bytesIn, fingerprintOnDisk, isBinary } from "./files.ts";
import { git, nulSeparated } from "./git.ts";
import { onlyImportsMoved, wholeFiles } from "./moves.ts";
import { checkedPath } from "./paths.ts";
import { supportKind } from "./supporting.ts";
import { mergeBase, resolveRef, type Workspace } from "./workspace.ts";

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
  plain: boolean;
}

function parseStatuses(output: string) {
  const fields = nulSeparated(output);
  const files: (Pick<FileChange, "path" | "oldPath" | "status"> & Blobs)[] = [];
  while (fields.length > 0) {
    const [letters = "", after = "", before = "", mode, modeBefore] = fields
      .shift()!
      .split(" ")
      .toReversed();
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
      plain: mode !== undefined && modeBefore === `:${mode}` && mode.startsWith("100"),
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

const unstored: Blobs = { before: "0".repeat(40), after: "0".repeat(40), plain: false };
const notStored = /^0+$/;

async function onlyImportsIn(range: ChangeRange, files: ReturnType<typeof parseStatuses>) {
  const edited = files.some(
    ({ status, before, after, plain }) => status === "renamed" && plain && before !== after,
  );
  if (!edited) return new Map<string, MoveProof>();
  const only = ["--diff-filter=R", wholeFiles, ...diffOptions];
  const args = ["diff", ...only, ...endsOf(range), "--"];
  const patch = await git(range.workspace.root, args).catch(() => "");
  return onlyImportsMoved(patch, files);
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
  known: ReviewedRange | undefined,
): Promise<ChangeRange> {
  const { root } = workspace;
  if (known?.merged) return { workspace, baseSha: known.baseSha, headSha };
  const base = await resolveRef(root, baseRef, known?.baseSha);
  return { workspace, baseSha: await mergeBase(root, base, headSha), headSha };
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
  const listed = parseStatuses(raw);
  const onlyImports = await onlyImportsIn(range, listed);
  const blobs = new Map(listed.map((file) => [file.path, file]));
  const files = await Promise.all(
    [...joinChanges(raw, counts), ...untracked].map(async (file) => {
      const { path, status } = file;
      const { before, after, plain } = blobs.get(path) ?? unstored;
      const now = notStored.test(after)
        ? await fingerprintOnDisk(range.workspace.root, path)
        : after;
      const kind = supportKind(path);
      const isSame = status === "renamed" && plain && before === now;
      const moved = isSame ? "same" : (plain && onlyImports.get(path)) || null;
      return {
        ...file,
        reviewed: false,
        moved,
        supportKind: kind,
        supporting: kind !== null && !losesTests({ ...file, moved, supportKind: kind }),
        fingerprint: `${before.slice(0, 16)}-${now.slice(0, 32)}`,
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
