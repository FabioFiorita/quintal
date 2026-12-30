import type { ListedTopic, News, TopicDetail } from "@porcelain/contracts";
import { endSession } from "@quintal/auth/client";
import {
  focusManager,
  MutationCache,
  QueryCache,
  QueryClient,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";
import type { PorcelainClient } from "./client.ts";
import { prefix, refusedWith, usePorcelainClient } from "./product.ts";
import { keys } from "./queries.ts";

const betweenLooks = 3000;

export type Connection = "live" | "lost";

function readMovedReviews(queries: QueryClient, { topics }: News) {
  const listed = queries.getQueryData<ListedTopic[]>(keys.topics);
  const versions = new Map(listed?.map(({ id, version }) => [id, version]));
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
    void queries.invalidateQueries({ queryKey: keys.samples(projectId) });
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

export function createPorcelainQueries() {
  const leaveWhenSignedOut = (error: unknown) => {
    if (refusedWith(error, "not_signed_in")) endSession(queries, prefix);
  };
  const queries: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: leaveWhenSignedOut }),
    mutationCache: new MutationCache({ onError: leaveWhenSignedOut }),
    defaultOptions: {
      queries: {
        networkMode: "always",
        refetchOnWindowFocus: false,
        retry: (failures, error) =>
          failures < 2 && !refusedWith(error, "not_signed_in", "not_found", "computer_off"),
        staleTime: 30_000,
      },
      mutations: { networkMode: "always" },
    },
  });
  focusManager.subscribe((focused) => {
    if (!focused) return;
    void queries.invalidateQueries({ queryKey: keys.everyTopic });
    void queries.invalidateQueries({ queryKey: keys.everyCanPull });
  });
  return queries;
}
