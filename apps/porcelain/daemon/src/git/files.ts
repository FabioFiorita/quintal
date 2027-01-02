import { createHash } from "node:crypto";
import { lstat, readFile, readlink } from "node:fs/promises";
import type { RepoFile } from "@porcelain/contracts";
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

const nowIn = /^[0-9a-f]{16}-(?!0+$)([0-9a-f]{32})$/;

export const textNamedBy = (fingerprint: string) => nowIn.exec(fingerprint)?.[1];

export async function keepTexts(
  { root, commit }: Workspace,
  files: readonly { path: string; fingerprint: string }[],
) {
  if (commit !== null) return;
  try {
    const listed = ["ls-files", "-z", "--modified", "--others", "--exclude-standard"];
    const unstored = new Set(nulSeparated(await git(root, listed)));
    const wanted = files.filter(
      ({ path, fingerprint }) => unstored.has(path) && textNamedBy(fingerprint) !== undefined,
    );
    const onDisk = await Promise.all(
      wanted.map(async ({ path }) => {
        const file = await pathInside(root, path);
        return (await lstat(file)).isFile() ? [file] : [];
      }),
    );
    const paths = onDisk.flat();
    if (paths.length > 0) await git(root, ["hash-object", "-w", "--no-filters", "--", ...paths]);
  } catch (error) {
    if (!(error instanceof DaemonError) && !isAbsent(error)) throw error;
  }
}

export async function textStored(root: string, id: string) {
  if (Number(await git(root, ["cat-file", "-s", id])) > textLimit) return undefined;
  const bytes = await gitBytes(root, ["cat-file", "blob", id]);
  return isBinary(bytes) ? undefined : bytes.toString("utf8");
}

export async function bytesAt(root: string, commit: string, path: string) {
  if (checkedPath(path).includes("\n")) throw new DaemonError("not_found");
  const answer = await gitBytes(root, ["cat-file", "--batch"], { input: `${commit}:${path}\n` });
  const start = answer.indexOf("\n") + 1;
  const [, size] = /^\w+ blob (\d+)\n$/.exec(answer.toString("utf8", 0, start)) ?? [];
  if (size === undefined) throw new DaemonError("not_found");
  if (Number(size) > textLimit) throw new DaemonError("file_too_large");
  return answer.subarray(start, start + Number(size));
}

export function bytesIn({ root, commit }: Workspace, path: string) {
  return commit === null ? bytesOnDisk(root, path) : bytesAt(root, commit, path);
}

export async function readText(workspace: Workspace, path: string): Promise<RepoFile> {
  const bytes = await bytesIn(workspace, path);
  if (isBinary(bytes)) throw new DaemonError("binary_file");
  return { path, content: bytes.toString("utf8") };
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

export async function readListed(workspace: Workspace, path: string) {
  if (!(await treePaths(workspace)).includes(path)) throw new DaemonError("not_found");
  return readText(workspace, path);
}
