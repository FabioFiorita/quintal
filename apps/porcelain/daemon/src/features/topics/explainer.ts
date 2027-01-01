import { realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, sep } from "node:path";
import { explainerKinds, type Explainer, type SaveExplainer } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { isAbsent, realFileInside } from "../../git/paths.ts";
import { keepPage } from "../../media/keep.ts";
import { mediaTypeOf } from "../../media/types.ts";
import { lastKnownHead } from "../heads/head.ts";

type Kind = Explainer["kind"];

const inlineEntry = "index.html";

async function placeOf(path: string) {
  try {
    if (isAbsolute(path)) return await realpath(path);
  } catch (error) {
    if (!isAbsent(error)) throw error;
  }
  throw new DaemonError("missing_media", path);
}

async function folderOf(path: string) {
  const folder = await placeOf(path);
  if (!(await stat(folder)).isDirectory()) throw new DaemonError("missing_media", path);
  return folder;
}

async function pageAt(htmlPath: string, assetDir: string) {
  const folder = await folderOf(assetDir);
  const page = relative(folder, await placeOf(htmlPath)).replaceAll(sep, "/");
  await realFileInside(folder, page);
  if (!mediaTypeOf(page)?.startsWith("text/html")) {
    throw new DaemonError("missing_media", htmlPath);
  }
  return { entry: page, from: folder };
}

export async function saveExplainer(
  context: DaemonContext,
  topicId: string,
  kind: Kind,
  { title, html, htmlPath, assetDir, writtenBy }: SaveExplainer,
): Promise<Explainer> {
  const { store, files, now } = context;
  const topic = await lastKnownHead(context, topicId);
  const place =
    htmlPath === undefined
      ? { entry: inlineEntry, from: assetDir === undefined ? null : await folderOf(assetDir) }
      : await pageAt(htmlPath, assetDir ?? dirname(htmlPath));
  const { folder, names } = await keepPage(context, topicId, { ...place, html });
  const explainer: Explainer = {
    kind,
    title: title ?? topic.title,
    entry: place.entry,
    assetDir: folder,
    plain: true,
    writtenBy,
    headSha: topic.headSha,
    updatedAt: now(),
  };
  const replaced = store.explainers.find(topicId, kind)?.assetDir;
  store.changeTopic(topicId, () =>
    store.explainers.save(topicId, kind, explainerKinds.indexOf(kind), explainer),
  );
  files.lendSoon(topicId, names);
  if (replaced) await files.remove(topicId, replaced);
  return explainer;
}
