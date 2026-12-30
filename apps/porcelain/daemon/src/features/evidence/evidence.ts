import { randomUUID } from "node:crypto";
import { stat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import type { Evidence, ChangeSide, NewEvidence } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { isAbsent } from "../../git/paths.ts";
import { nextPosition } from "../../store.ts";
import { keepEvidence } from "../../media/keep.ts";
import { mediaTypeOf } from "../../media/serve.ts";

const played = /^(?:image|video)\//;

async function checkMedia(path: string) {
  if (!isAbsolute(path) || !played.test(mediaTypeOf(path) ?? "")) {
    throw new DaemonError("missing_media", path);
  }
  try {
    if ((await stat(path)).isFile()) return;
  } catch (error) {
    if (!isAbsent(error)) throw error;
  }
  throw new DaemonError("missing_media", path);
}

const pathsOf = ({ before, after }: NewEvidence) =>
  [before, after]
    .flatMap((media) => [media?.path, media?.posterPath])
    .filter((path) => path !== undefined);

export async function addEvidence(
  context: DaemonContext,
  topicId: string,
  added: readonly NewEvidence[],
) {
  const { store } = context;
  store.topic(topicId);
  for (const path of added.flatMap(pathsOf)) await checkMedia(path);
  const kept: NewEvidence[] = [];
  for (const item of added) kept.push(await keepEvidence(context, topicId, item));
  store.changeTopic(topicId, () => {
    let position = nextPosition(store.evidence.list(topicId));
    for (const { id = randomUUID(), sortOrder, ...evidence } of kept) {
      const order = sortOrder ?? store.evidence.find(topicId, id)?.sortOrder ?? position++;
      store.evidence.save(topicId, id, order, { ...evidence, id, topicId, sortOrder: order });
    }
  });
  return store.evidence.list(topicId);
}

export function removeEvidence({ store }: DaemonContext, topicId: string, evidenceId: string) {
  store.changeTopic(topicId, () => {
    if (!store.evidence.remove(topicId, evidenceId)) throw new DaemonError("not_found");
  });
}

export function mediaOf(
  { store }: DaemonContext,
  topicId: string,
  evidenceId: string,
  side: ChangeSide,
): NonNullable<Evidence["before"]> {
  const media = store.evidence.find(topicId, evidenceId)?.[side];
  if (!media) throw new DaemonError("not_found");
  return media;
}
