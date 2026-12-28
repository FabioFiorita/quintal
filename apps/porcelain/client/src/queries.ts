import type { ChangeScope } from "@porcelain/contracts";
import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import type { PorcelainClient } from "./client.ts";
import { query, usePorcelainClient } from "./product.ts";

export const keys = {
  machine: ["machine"],
  projects: ["projects"],
  repositories: ["repositories"],
  fileLayout: (projectId: string) => ["projects", projectId, "files"] as const,
  topics: ["topics"],
  topic: (topicId: string) => ["topic", topicId] as const,
  changes: (topicId: string, scope: ChangeScope) => ["topic", topicId, "changes", scope] as const,
} as const;

const never = { staleTime: Infinity } as const;
const always = { staleTime: 0 } as const;

export const [, useMachine] = query(keys.machine, (client) => client.machine());

export const [, useProjects] = query(keys.projects, async (client) => {
  const { projects } = await client.projects();
  return projects;
});

export const [, useRepositories] = query(
  keys.repositories,
  async (client) => {
    const { repositories } = await client.repositories();
    return repositories;
  },
  always,
);

export const [, useTopics] = query(keys.topics, async (client) => {
  const { topics } = await client.topics();
  return topics;
});

export const [, useTopic] = query(
  (topicId: string) => [...keys.topic(topicId), "detail"] as const,
  (client, _signal, topicId) => client.topic(topicId),
);

export const [, useMedia] = query(
  (topicId: string) => ["media", topicId] as const,
  (client, _signal, topicId) => client.media(topicId),
  { staleTime: 6 * 60 * 60 * 1000 },
);

export const [, useChanges] = query(
  keys.changes,
  (client, _signal, topicId, scope) => client.changes(topicId, scope),
  always,
);

export const [, useFileDiff] = query(
  (topicId: string, scope: ChangeScope, path: string) =>
    [...keys.topic(topicId), "diff", scope, path] as const,
  (client, signal, topicId, scope, path) => client.fileDiff(topicId, scope, path, signal),
  always,
);

export const [, useTree] = query(
  (topicId: string) => [...keys.topic(topicId), "tree"] as const,
  async (client, _signal, topicId) => {
    const { paths } = await client.tree(topicId);
    return paths;
  },
  always,
);

export const [, useFileLayout] = query(keys.fileLayout, (client, _signal, projectId) =>
  client.fileLayout(projectId),
);

export const [, useFile] = query(
  (topicId: string, path: string) => [...keys.topic(topicId), "file", path] as const,
  (client, _signal, topicId, path) => client.file(topicId, path),
  always,
);

export const [, useCommit] = query(
  (topicId: string, sha: string) => ["commit", topicId, sha] as const,
  (client, _signal, topicId, sha) => client.commitDetail(topicId, sha),
  never,
);

export const [, useHistory] = query(
  (topicId: string) => [...keys.topic(topicId), "history"] as const,
  async (client, _signal, topicId) => {
    const { history } = await client.history(topicId);
    return history;
  },
);

export const [, useDeliveries] = query(
  (topicId: string) => [...keys.topic(topicId), "deliveries"] as const,
  async (client, _signal, topicId) => {
    const { deliveries } = await client.deliveries(topicId);
    return deliveries;
  },
);

const logQuery = (client: PorcelainClient, topicId: string) =>
  infiniteQueryOptions({
    queryKey: [...keys.topic(topicId), "log"] as const,
    queryFn: ({ pageParam }) => client.log(topicId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.hasMore ? pages.flatMap(({ commits }) => commits).length : undefined,
  });

export const useLog = (topicId: string) =>
  useInfiniteQuery(logQuery(usePorcelainClient(), topicId));
