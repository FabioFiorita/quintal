import { readdir, stat } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import type { NearbyRepository } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";

const deepest = 5;
const mostFolders = 5000;
const mostShown = 200;
const neverCode = new Set(["node_modules", "Library", "Applications", "snap"]);

async function entriesOf(folder: string) {
  try {
    return await readdir(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function lastWritten(root: string) {
  const files = ["index", "HEAD"].map((name) => stat(join(root, ".git", name)));
  const written = (await Promise.allSettled(files)).flatMap((one) =>
    one.status === "fulfilled" ? [one.value.mtimeMs] : [],
  );
  return written.length > 0 ? Math.max(...written) : undefined;
}

async function repositoriesUnder(home: string) {
  const found: string[] = [];
  let level = [home];
  let seen = 0;
  for (let depth = 0; depth < deepest && seen < mostFolders; depth++) {
    const looked = level.slice(0, mostFolders - seen);
    seen += looked.length;
    const inside = await Promise.all(
      looked.map(async (folder) => {
        const entries = await entriesOf(folder);
        const git = folder === home ? undefined : entries.find(({ name }) => name === ".git");
        if (git?.isDirectory()) found.push(folder);
        if (git) return [];
        return entries
          .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
          .filter(({ name }) => !neverCode.has(name))
          .map(({ name }) => join(folder, name));
      }),
    );
    level = inside.flat();
  }
  return found;
}

export async function nearbyRepositories({
  store,
  machine: { home },
}: DaemonContext): Promise<NearbyRepository[]> {
  const added = new Set(store.projects().map(({ repoPath }) => repoPath));
  const waiting = (await repositoriesUnder(home)).filter((path) => !added.has(path));
  const dated = await Promise.all(
    waiting.map(async (path) => ({ path, usedAt: await lastWritten(path) })),
  );
  return dated
    .flatMap(({ path, usedAt }) => (usedAt === undefined ? [] : [{ path, usedAt }]))
    .sort((one, other) => other.usedAt - one.usedAt)
    .slice(0, mostShown)
    .map(({ path, usedAt }) => ({
      name: basename(path),
      path,
      place: `~/${relative(home, path)}`,
      usedAt: new Date(usedAt).toISOString(),
    }));
}
