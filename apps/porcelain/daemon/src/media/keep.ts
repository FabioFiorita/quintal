import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import type { NewEvidence } from "@porcelain/contracts";
import type { DaemonContext } from "../context.ts";
import { DaemonError } from "../errors.ts";
import { isAbsent, realFileInside } from "../git/paths.ts";
import { sixAtATime } from "../six-at-a-time.ts";
import { mediaTypeOf } from "./types.ts";

type Keeper = Pick<DaemonContext, "kept">;
type Media = NonNullable<NewEvidence["before"]>;

async function hashOf(path: string) {
  const hash = createHash("sha256");
  try {
    await pipeline(createReadStream(path), hash);
  } catch (error) {
    if (isAbsent(error)) throw new DaemonError("missing_media", path);
    throw error;
  }
  return hash.digest("hex");
}

async function keepFile({ kept }: Keeper, topicId: string, path: string) {
  const type = mediaTypeOf(path);
  if (type === undefined) throw new DaemonError("missing_media", path);
  const name = `${await hashOf(path)}${extname(path).toLowerCase()}`;
  await kept.keepFile(topicId, { name, type, path });
  return name;
}

export async function keepEvidence<Shown extends NewEvidence>(
  context: Keeper,
  topicId: string,
  evidence: Shown,
): Promise<Shown> {
  const keep = async (media: Media) => ({
    ...media,
    path: await keepFile(context, topicId, media.path),
    ...(media.posterPath && { posterPath: await keepFile(context, topicId, media.posterPath) }),
  });
  const { before, after } = evidence;
  return {
    ...evidence,
    ...(before && { before: await keep(before) }),
    ...(after && { after: await keep(after) }),
  };
}

const entryLimit = 5000;
const skipped = new Set([".git", "node_modules"]);

const needsOwnFolder = (folder: string) =>
  new DaemonError("invalid_input", `${folder} holds too much. Give the page a folder of its own.`);

const isRefused = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "EACCES";

async function filesUnder(folder: string) {
  const files: { path: string; type: string }[] = [];
  const waiting = [""];
  let seen = 0;
  for (let inside = waiting.pop(); inside !== undefined; inside = waiting.pop()) {
    const place = join(folder, inside);
    const entries = await readdir(place, { withFileTypes: true }).catch((error: unknown) => {
      throw isRefused(error) ? needsOwnFolder(folder) : error;
    });
    for (const entry of entries) {
      if (++seen > entryLimit) throw needsOwnFolder(folder);
      const path = inside === "" ? entry.name : `${inside}/${entry.name}`;
      const type = mediaTypeOf(path);
      if (skipped.has(entry.name)) continue;
      if (entry.isDirectory()) waiting.push(path);
      else if (type !== undefined) files.push({ path, type });
    }
  }
  return files;
}

export async function dropFiles({ kept }: Keeper, topicId: string, names: readonly string[]) {
  if (names.length === 0) return;
  await kept
    .removeFiles(topicId, names)
    .catch((error: unknown) => console.error("Files nobody shows any more stay kept", error));
}

export const dropFolder = (context: Keeper, topicId: string, folder: string) =>
  dropFiles(context, topicId, [`${folder}/`]);

export async function keepFolder(context: Keeper, topicId: string, folder: string) {
  const files = await filesUnder(folder);
  const name = randomUUID();
  try {
    await sixAtATime(files, async ({ path, type }) => {
      const real = await realFileInside(folder, path).catch((error: unknown) => {
        if (error instanceof DaemonError) return undefined;
        throw error;
      });
      if (real === undefined) return;
      await context.kept.keepFile(topicId, { name: `${name}/${path}`, type, path: real });
    });
  } catch (error) {
    await dropFolder(context, topicId, name);
    throw error;
  }
  return name;
}
