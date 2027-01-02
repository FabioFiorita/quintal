import type { ListedTopic, News, TopicDetail } from "@porcelain/contracts";
import { isTransient, type OfflineQueryClientOptions } from "@quintal/api/client";
import { focusManager, queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { PorcelainClient } from "./client.ts";
import { porcelain, refusedWith, usePorcelainClient } from "./product.ts";
import { keys } from "./keys.ts";

const betweenLooks = 3000;

export type Connection = "live" | "lost";

function readMovedReviews(queries: QueryClient, { topics }: News) {
  const listed = queries.getQueryData<ListedTopic[]>(keys.topics);
  const versions = new Map(listed?.map(({ id, version }) => [id, version]));
  if (listed && listed.length !== topics.length) {
    void queries.invalidateQueries({ queryKey: keys.everyUnreviewed });
  }
  const isListed = ({ topicId, version }: News["topics"][number]) =>
    versions.get(topicId) === version;
  if (listed && (listed.length !== topics.length || !topics.every(isListed))) {
    void queries.invalidateQueries({ queryKey: keys.topics });
  }
  for (const { topicId, version } of topics) {
    const known = queries.getQueryData<TopicDetail>(keys.detail(topicId));
    if (known && known.topic.version < version) {
      void queries.invalidateQueries({ queryKey: keys.topic(topicId) });
    }
  }
}

function readMovedProjects(queries: QueryClient, before: News, { projects }: News) {
  const changedAt = new Map(before.projects.map((one) => [one.projectId, one.changedAt]));
  const moved = projects.filter((one) => changedAt.get(one.projectId) !== one.changedAt);
  if (moved.length === 0 && projects.length === before.projects.length) return;
  void queries.invalidateQueries({ queryKey: keys.projects });
  void queries.invalidateQueries({ queryKey: keys.everyTopic });
  for (const { projectId } of moved) {
    void queries.invalidateQueries({ queryKey: keys.patterns(projectId) });
  }
}

const newsQuery = (client: PorcelainClient) =>
  queryOptions({
    queryKey: keys.news,
    queryFn: async ({ signal, client: queries }) => {
      const before = queries.getQueryData<News>(keys.news);
      const news = await client.news(signal);
      readMovedReviews(queries, news);
      if (before) readMovedProjects(queries, before, news);
      return news;
    },
    staleTime: 0,
    refetchInterval: betweenLooks,
    refetchOnWindowFocus: "always",
    retry: false,
  });

export function useLiveUpdates(): Connection {
  return useQuery(newsQuery(usePorcelainClient())).isError ? "lost" : "live";
}

const { createQueryClient, keepOffline } = porcelain.offline([]);

export { keepOffline };

export function createPorcelainQueryClient(
  client: PorcelainClient,
  options?: OfflineQueryClientOptions,
) {
  const queries = createQueryClient(client, options);
  queries.setQueryDefaults([porcelain.prefix], {
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: (failures, error) =>
      failures < 2 && isTransient(error) && !refusedWith(error, "computer_off"),
    staleTime: 30_000,
  });
  focusManager.subscribe((focused) => {
    if (!focused) return;
    void queries.invalidateQueries({ queryKey: keys.everyTopic });
    void queries.invalidateQueries({ queryKey: keys.everyCanPull });
  });
  return queries;
}
