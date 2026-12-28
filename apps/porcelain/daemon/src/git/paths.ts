import { lstat, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { DaemonError } from "../errors.ts";

const isGitFolder = (segment: string) => segment.toLowerCase() === ".git";

export function checkedPath(path: string) {
  const segments = path.split("/");
  const climbs = segments.some((segment) => segment === "" || segment === "." || segment === "..");
  if (climbs || isAbsolute(path) || path.includes("\0") || segments.some(isGitFolder)) {
    throw new DaemonError("forbidden_path");
  }
  return path;
}

function checkInside(root: string, real: string) {
  const inside = relative(root, real);
  const segments = inside.split(sep);
  if (segments[0] === ".." || isAbsolute(inside) || segments.some(isGitFolder)) {
    throw new DaemonError("forbidden_path");
  }
}

const absent = new Set(["ENOENT", "ENOTDIR"]);

export function isAbsent(error: unknown) {
  return error instanceof Error && "code" in error && absent.has(String(error.code));
}

export async function pathInside(root: string, path: string) {
  try {
    const realRoot = await realpath(root);
    const file = join(realRoot, checkedPath(path));
    const folder = await realpath(dirname(file));
    checkInside(realRoot, folder);
    return join(folder, basename(file));
  } catch (error) {
    if (isAbsent(error)) throw new DaemonError("not_found");
    throw error;
  }
}

export async function realFileInside(root: string, path: string) {
  const file = await pathInside(root, path);
  try {
    const real = await realpath(file);
    checkInside(await realpath(root), real);
    if (!(await lstat(real)).isFile()) throw new DaemonError("not_found");
    return real;
  } catch (error) {
    if (isAbsent(error)) throw new DaemonError("not_found");
    throw error;
  }
}
