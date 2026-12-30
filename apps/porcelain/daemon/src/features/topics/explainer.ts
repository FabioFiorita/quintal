import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, sep } from "node:path";
import {
  explainerKinds,
  explainerPage,
  explainerSandbox,
  type Explainer,
  type SaveExplainer,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { checkedPath, isAbsent, realFileInside } from "../../git/paths.ts";
import { dropFolder, keepFolder } from "../../media/keep.ts";
import { mediaTypeOf, serveFile } from "../../media/serve.ts";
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
  return { entry: page, assetDir: folder };
}

export async function saveExplainer(
  context: DaemonContext,
  topicId: string,
  kind: Kind,
  { title, html, htmlPath, assetDir, writtenBy }: SaveExplainer,
): Promise<Explainer> {
  const { store, now } = context;
  const topic = await lastKnownHead(context, topicId);
  const place =
    htmlPath === undefined
      ? { entry: inlineEntry, assetDir: assetDir === undefined ? null : await folderOf(assetDir) }
      : await pageAt(htmlPath, assetDir ?? dirname(htmlPath));
  const explainer: Explainer = {
    kind,
    title: title ?? topic.title,
    entry: place.entry,
    assetDir: place.assetDir && (await keepFolder(context, topicId, place.assetDir)),
    html: html ?? null,
    writtenBy,
    headSha: topic.headSha,
    updatedAt: now(),
  };
  const replaced = store.explainers.find(topicId, kind)?.assetDir;
  store.changeTopic(topicId, () =>
    store.explainers.save(topicId, kind, explainerKinds.indexOf(kind), explainer),
  );
  if (replaced !== explainer.assetDir) await dropFolder(context, topicId, replaced);
  return explainer;
}

export async function explainerAsset(
  { store }: DaemonContext,
  request: Request,
  topicId: string,
  kind: Kind,
  asset: string,
) {
  const explainer = store.explainers.find(topicId, kind);
  if (!explainer) throw new DaemonError("not_found");
  const { entry, assetDir, html } = explainer;
  if (asset === "") {
    return new Response(null, {
      status: 302,
      headers: { ...explainerSandbox, location: `./${entry}` },
    });
  }
  if (html !== null && asset === entry) return explainerPage(html);
  if (assetDir === null) throw new DaemonError("not_found");
  const file = await realFileInside(assetDir, checkedPath(asset));
  if (asset === entry) return explainerPage(await readFile(file, "utf8"));
  return serveFile(request, file, explainerSandbox);
}
