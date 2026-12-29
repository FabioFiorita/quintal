import type { ChangeScope } from "@porcelain/contracts";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import type { PorcelainClient } from "./client.ts";
import { usePorcelainClient } from "./product.ts";
import { changesQuery, fileDiffQuery, topicQuery } from "./queries.ts";
import { firstDrawn, type Order, type ShownFiles } from "./review/arrange.ts";
import { codeOf, patchedFile } from "./review/diff.ts";
import { tokensQuery } from "./review/use-tokens.ts";

const justRead = { staleTime: 10_000, retry: false } as const;

async function readDiff(
  queries: QueryClient,
  client: PorcelainClient,
  topicId: string,
  scope: ChangeScope,
  path: string,
) {
  const query = fileDiffQuery(client, topicId, scope, path);
  await queries.prefetchQuery({ ...query, ...justRead });
  const diff = queries.getQueryData(query.queryKey);
  const shown = diff && patchedFile(path, diff);
  if (!shown || !("patched" in shown)) return;
  for (const code of Object.values(codeOf(shown.patched))) {
    void queries.prefetchQuery(tokensQuery(path, code));
  }
}

export async function readTopicAhead(
  queries: QueryClient,
  client: PorcelainClient,
  topicId: string,
  view: { order: Order; shown: ShownFiles },
) {
  void queries.prefetchQuery({ ...topicQuery(client, topicId), ...justRead });
  const query = changesQuery(client, topicId, "topic");
  await queries.prefetchQuery({ ...query, ...justRead });
  const changes = queries.getQueryData(query.queryKey);
  const first = changes && firstDrawn(changes, view);
  if (first) await readDiff(queries, client, topicId, "topic", first.path);
}

export function useReadAhead(topicId: string, scope: ChangeScope) {
  const queries = useQueryClient();
  const client = usePorcelainClient();
  return (path: string) => void readDiff(queries, client, topicId, scope, path);
}
