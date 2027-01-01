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

type Keeper = Pick<DaemonContext, "files">;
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

async function keepFile({ files }: Keeper, topicId: string, path: string) {
  if (mediaTypeOf(path) === undefined) throw new DaemonError("missing_media", path);
  const name = `${await hashOf(path)}${extname(path).toLowerCase()}`;
  await files.keep(topicId, name, path);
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
  const files: string[] = [];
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
      if (skipped.has(entry.name)) continue;
      if (entry.isDirectory()) waiting.push(path);
      else if (mediaTypeOf(path) !== undefined) files.push(path);
    }
  }
  return files;
}

async function keepAssets({ files }: Keeper, topicId: string, folder: string, from: string) {
  const names: string[] = [];
  await sixAtATime(await filesUnder(from), async (path) => {
    const real = await realFileInside(from, path).catch((error: unknown) => {
      if (error instanceof DaemonError) return undefined;
      throw error;
    });
    if (real === undefined) return;
    await files.keep(topicId, `${folder}/${path}`, real);
    names.push(`${folder}/${path}`);
  });
  return names;
}

export async function keepPage(
  context: Keeper,
  topicId: string,
  { entry, html, from }: { entry: string; html: string | undefined; from: string | null },
) {
  const { files } = context;
  const folder = randomUUID();
  try {
    const names = from === null ? [] : await keepAssets(context, topicId, folder, from);
    if (html === undefined) return { folder, names };
    const page = `${folder}/${entry}`;
    await files.write(topicId, page, html);
    return { folder, names: [page, ...names] };
  } catch (error) {
    await files.remove(topicId, folder);
    throw error;
  }
}
