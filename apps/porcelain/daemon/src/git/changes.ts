import type { ChangedFile, ChangeScope, FileDiff } from "@porcelain/contracts";
import { DaemonError } from "../errors.ts";
import { bytesAt, bytesIn, isBinary } from "./files.ts";
import { git, nulSeparated } from "./git.ts";
import { mergeBase, type Workspace } from "./workspace.ts";

export const diffOptions = ["-M", "--no-ext-diff", "--no-textconv", "--no-color"];
export const patchLimit = 4 * 1024 * 1024;

const statusOf: Record<string, ChangedFile["status"]> = {
  A: "added",
  C: "added",
  D: "deleted",
  R: "renamed",
};

function parseStatuses(output: string) {
  const fields = nulSeparated(output);
  const files: Pick<ChangedFile, "path" | "oldPath" | "status">[] = [];
  while (fields.length > 0) {
    const letter = fields.shift()![0]!;
    const first = fields.shift() ?? "";
    const moved = letter === "R" || letter === "C";
    const path = moved ? (fields.shift() ?? "") : first;
    files.push({
      path,
      oldPath: letter === "R" ? first : null,
      status: statusOf[letter] ?? "modified",
    });
  }
  return files;
}

function parseCounts(output: string) {
  const counts = new Map<string, Pick<ChangedFile, "additions" | "deletions" | "binary">>();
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

export function joinChanges(statuses: string, counts: string): ChangedFile[] {
  const countsOf = parseCounts(counts);
  return parseStatuses(statuses).map((file) => ({
    ...file,
    ...(countsOf.get(file.path) ?? { additions: 0, deletions: 0, binary: false }),
  }));
}

async function untrackedFiles(workspace: Workspace): Promise<ChangedFile[]> {
  if (workspace.commit !== null) return [];
  const paths = nulSeparated(
    await git(workspace.root, ["ls-files", "-z", "--others", "--exclude-standard"]),
  );
  return Promise.all(
    paths
      .filter((path) => !path.endsWith("/"))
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

export function linesOf(text: string) {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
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

export async function changedFiles(range: ChangeRange): Promise<ChangedFile[]> {
  const { workspace } = range;
  const diff = (format: string) =>
    git(workspace.root, ["diff", format, "-z", ...diffOptions, ...endsOf(range), "--"]);
  const [statuses, counts, untracked] = await Promise.all([
    diff("--name-status"),
    diff("--numstat"),
    untrackedFiles(workspace),
  ]);
  return [...joinChanges(statuses, counts), ...untracked].sort((a, b) =>
    a.path < b.path ? -1 : 1,
  );
}

function patchOf(range: ChangeRange, { path, oldPath, status }: ChangedFile) {
  const { root } = range.workspace;
  if (status === "untracked") {
    const args = ["diff", "--no-index", ...diffOptions, "--", "/dev/null", path];
    return git(root, args, { differs: true });
  }
  const paths = oldPath === null ? [path] : [oldPath, path];
  return git(root, ["diff", ...diffOptions, ...endsOf(range), "--", ...paths]);
}

export async function fileDiff(range: ChangeRange, path: string): Promise<FileDiff> {
  const file = (await changedFiles(range)).find((changed) => changed.path === path);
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
