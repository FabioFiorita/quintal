import type { ChangeScope } from "@porcelain/contracts";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import type { PorcelainClient } from "./client.ts";
import { usePorcelainClient } from "./product.ts";
import { deliveriesQuery } from "./features/agents/send.ts";
import { changesQuery, fileDiffQuery } from "./features/changes/files.ts";
import { topicQuery } from "./features/topics/topics.ts";
import { firstDrawn, type Order, type ShownFiles } from "./features/changes/arrange.ts";
import { codeOf, patchedFile, patchedSince } from "./features/changes/diff.ts";
import { tokensQuery } from "./features/code/use-tokens.ts";

interface Place {
  readonly queries: QueryClient;
  readonly client: PorcelainClient;
  readonly topicId: string;
  readonly scope: ChangeScope;
}

const justRead = { staleTime: 10_000, retry: false } as const;
const nothing = () => undefined;

async function readDiff({ queries, client, topicId, scope }: Place, path: string) {
  const query = fileDiffQuery(client, topicId, scope, path);
  const diff = await queries.query({ ...query, ...justRead }).catch(nothing);
  const shown = diff && (patchedSince(path, diff) ?? patchedFile(path, diff));
  if (!shown || !("patched" in shown)) return;
  for (const code of Object.values(codeOf(shown.patched))) {
    void queries.query(tokensQuery(path, code)).catch(nothing);
  }
}

export async function readTopicAhead(
  queries: QueryClient,
  client: PorcelainClient,
  topicId: string,
  { open, ...view }: { order: Order; shown: ShownFiles; open: string | undefined },
) {
  const read = queries.query({ ...changesQuery(client, topicId, "topic"), ...justRead });
  void queries.query({ ...topicQuery(client, topicId), ...justRead }).catch(nothing);
  void queries.query({ ...deliveriesQuery(client, topicId), ...justRead }).catch(nothing);
  const changes = await read.catch(nothing);
  const path = open ?? (changes && firstDrawn(changes, view)?.path);
  if (path) await readDiff({ queries, client, topicId, scope: "topic" }, path);
}

function skippingPassedOver(read: (place: Place, path: string) => Promise<void>) {
  let latest: Parameters<typeof read> | undefined;
  let reading = false;
  return async (place: Place, path: string) => {
    latest = [place, path];
    if (reading) return;
    reading = true;
    while (latest) {
      const next = latest;
      latest = undefined;
      await read(...next);
    }
    reading = false;
  };
}

const readPointedAt = skippingPassedOver(readDiff);

export function useReadAhead(topicId: string, scope: ChangeScope) {
  const place = { queries: useQueryClient(), client: usePorcelainClient(), topicId, scope };
  return {
    readNearby: (paths: readonly string[]) =>
      new Set(paths).forEach((path) => void readDiff(place, path)),
    readPointedAt: (path: string) => void readPointedAt(place, path),
  };
}
