import { createHash } from "node:crypto";
import { lstat, open, readFile, readlink } from "node:fs/promises";
import { constants } from "node:fs";
import type { RepoFile, WriteFile } from "@porcelain/contracts";
import { DaemonError } from "../errors.ts";
import { git, gitBytes, nulSeparated } from "./git.ts";
import { checkedPath, isAbsent, pathInside } from "./paths.ts";
import type { Workspace } from "./workspace.ts";

const textLimit = 2 * 1024 * 1024;

export const isBinary = (bytes: Buffer) => bytes.subarray(0, 8000).includes(0);

async function bytesOnDisk(root: string, path: string) {
  const file = await pathInside(root, path);
  try {
    const found = await lstat(file);
    if (found.isSymbolicLink()) return Buffer.from(await readlink(file));
    if (!found.isFile()) throw new DaemonError("not_found");
    if (found.size > textLimit) throw new DaemonError("file_too_large");
    return await readFile(file);
  } catch (error) {
    if (isAbsent(error)) throw new DaemonError("not_found");
    throw error;
  }
}

export async function fingerprintOnDisk(root: string, path: string) {
  try {
    const { size, mtimeMs } = await lstat(await pathInside(root, path));
    if (size > textLimit) return `${size}-${mtimeMs}`;
    const bytes = await bytesOnDisk(root, path);
    return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  } catch (error) {
    if (isAbsent(error) || error instanceof DaemonError) return "gone";
    throw error;
  }
}

export async function bytesAt(root: string, commit: string, path: string) {
  const entry = await git(root, ["ls-tree", "-l", "-z", commit, "--", checkedPath(path)]);
  const [, kind, blob = "", size] = /^\d+ (\w+) (\w+) +(\d+|-)\t/.exec(entry) ?? [];
  if (kind !== "blob") throw new DaemonError("not_found");
  if (Number(size) > textLimit) throw new DaemonError("file_too_large");
  return gitBytes(root, ["cat-file", "blob", blob]);
}

export function bytesIn({ root, commit }: Workspace, path: string) {
  return commit === null ? bytesOnDisk(root, path) : bytesAt(root, commit, path);
}

const hashOf = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export async function readText(workspace: Workspace, path: string): Promise<RepoFile> {
  const bytes = await bytesIn(workspace, path);
  if (isBinary(bytes)) throw new DaemonError("binary_file");
  return { path, content: bytes.toString("utf8"), hash: hashOf(bytes) };
}

export async function writeText(root: string, { path, content, hash }: WriteFile) {
  const file = await pathInside(root, path);
  const current = await bytesOnDisk(root, path);
  if ((await lstat(file)).isSymbolicLink()) throw new DaemonError("forbidden_path");
  if (isBinary(current)) throw new DaemonError("binary_file");
  if (hashOf(current) !== hash) throw new DaemonError("file_changed");
  await using handle = await open(
    file,
    constants.O_WRONLY | constants.O_TRUNC | constants.O_NOFOLLOW,
  );
  await handle.writeFile(content);
  return { path, content, hash: hashOf(Buffer.from(content)) };
}

export async function treePaths({ root, commit }: Workspace) {
  if (commit !== null) {
    return nulSeparated(await git(root, ["ls-tree", "-r", "-z", "--name-only", commit]));
  }
  const [present, deleted] = await Promise.all([
    git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]),
    git(root, ["ls-files", "-z", "--deleted"]),
  ]);
  const gone = new Set(nulSeparated(deleted));
  return [...new Set(nulSeparated(present))].filter((path) => !gone.has(path)).sort();
}
