import { createHash, randomUUID } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import { copyFile, mkdir, readdir, rename, rm } from "node:fs/promises";
import { dirname, extname, join, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { isDeepStrictEqual } from "node:util";
import { explainerKinds, type ChangeSide, type NewEvidence } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { isAbsent, realFileInside } from "../../git/paths.ts";
import { mediaTypeOf } from "./serve.ts";

const folderFor = ({ mediaDir }: DaemonContext, topicId: string) => join(mediaDir, topicId);

const isKept = (context: DaemonContext, topicId: string, path: string) =>
  path.startsWith(folderFor(context, topicId) + sep);

const copy = (from: string, to: string) => copyFile(from, to, constants.COPYFILE_FICLONE);

async function keepFile(context: DaemonContext, topicId: string, path: string) {
  if (isKept(context, topicId, path)) return path;
  const folder = folderFor(context, topicId);
  await mkdir(folder, { recursive: true });
  const draft = join(folder, randomUUID());
  try {
    await copy(path, draft);
    const hash = createHash("sha256");
    await pipeline(createReadStream(draft), hash);
    const kept = join(folder, `${hash.digest("hex")}${extname(path).toLowerCase()}`);
    await rename(draft, kept);
    return kept;
  } catch (error) {
    await rm(draft, { force: true });
    if (isAbsent(error)) throw new DaemonError("missing_media", path);
    throw error;
  }
}

type Keep = (path: string) => Promise<string>;

async function keepMedia(media: NonNullable<NewEvidence["before"]>, keep: Keep) {
  const { path, posterPath } = media;
  return {
    ...media,
    path: await keep(path),
    ...(posterPath && { posterPath: await keep(posterPath) }),
  };
}

async function keepSides<Shown extends Pick<NewEvidence, ChangeSide>>(
  evidence: Shown,
  keep: Keep,
): Promise<Shown> {
  const { before, after } = evidence;
  return {
    ...evidence,
    ...(before && { before: await keepMedia(before, keep) }),
    ...(after && { after: await keepMedia(after, keep) }),
  };
}

export const keepEvidence = <Shown extends NewEvidence>(
  context: DaemonContext,
  topicId: string,
  evidence: Shown,
) => keepSides(evidence, (path) => keepFile(context, topicId, path));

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

export async function keepFolder(context: DaemonContext, topicId: string, folder: string) {
  if (isKept(context, topicId, folder)) return folder;
  const files = await filesUnder(folder);
  const kept = join(folderFor(context, topicId), randomUUID());
  await mkdir(kept, { recursive: true });
  try {
    for (const path of files) {
      const real = await realFileInside(folder, path).catch((error: unknown) => {
        if (error instanceof DaemonError) return undefined;
        throw error;
      });
      if (real === undefined) continue;
      await mkdir(dirname(join(kept, path)), { recursive: true });
      await copy(real, join(kept, path));
    }
    return kept;
  } catch (error) {
    await rm(kept, { recursive: true, force: true });
    throw error;
  }
}

export async function dropFolder(
  context: DaemonContext,
  topicId: string,
  folder: string | null | undefined,
) {
  if (folder && isKept(context, topicId, folder)) {
    await rm(folder, { recursive: true, force: true });
  }
}

async function orLeave(path: string, work: Promise<string>) {
  try {
    return await work;
  } catch (error) {
    console.error(`${path} wasn't kept with its review`, error);
    return path;
  }
}

export async function keepShown(context: DaemonContext, topicId: string) {
  const { store } = context;
  for (const item of store.evidence.list(topicId)) {
    const kept = await keepSides(item, (path) => orLeave(path, keepFile(context, topicId, path)));
    if (isDeepStrictEqual(kept, item)) continue;
    store.changeTopic(topicId, () => store.evidence.save(topicId, item.id, item.sortOrder, kept));
  }
  for (const page of store.explainers.list(topicId)) {
    if (page.assetDir === null) continue;
    const assetDir = await orLeave(page.assetDir, keepFolder(context, topicId, page.assetDir));
    if (assetDir === page.assetDir) continue;
    const position = explainerKinds.indexOf(page.kind);
    store.changeTopic(topicId, () =>
      store.explainers.save(topicId, page.kind, position, { ...page, assetDir }),
    );
  }
}
