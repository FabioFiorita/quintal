import type { ChangeScope } from "@porcelain/contracts";
import { prefix, query } from "./product.ts";

export const keys = {
  news: [prefix, "news"],
  settings: [prefix, "settings"],
  computers: [prefix, "computers"],
  projects: [prefix, "projects"],
  samples: (projectId: string) => [prefix, "samples", projectId] as const,
  topics: [prefix, "topics"],
  everyCanPull: [prefix, "can pull"],
  canPull: (topicId: string) => [prefix, "can pull", topicId] as const,
  everyTopic: [prefix, "topic"],
  topic: (topicId: string) => [prefix, "topic", topicId] as const,
  detail: (topicId: string) => [prefix, "topic", topicId, "detail"] as const,
  changes: (topicId: string, scope: ChangeScope) =>
    [prefix, "topic", topicId, "changes", scope] as const,
} as const;

const never = { staleTime: Infinity } as const;
const always = { staleTime: 0 } as const;

export const [, useMachine] = query(
  (computerId: string) => [prefix, "machine", computerId] as const,
  (client, _signal, computerId) => client.machine(computerId),
  { retry: false },
);

export const [, useReviewSettings] = query(keys.settings, (client) => client.settings());

export const [, useProjects] = query(keys.projects, async (client) => {
  const { projects } = await client.projects();
  return projects;
});

export const [, useSamples] = query(
  keys.samples,
  (client, _signal, projectId) => client.samples(projectId),
  always,
);

export const [, useSampledFile] = query(
  (projectId: string, area: string, path: string) =>
    [...keys.samples(projectId), "file", area, path] as const,
  (client, _signal, projectId, area, path) => client.sampledFile(projectId, area, path),
);

export const [, useTopics] = query(keys.topics, async (client) => {
  const { topics } = await client.topics();
  return topics;
});

export const [topicQuery, useTopic] = query(keys.detail, (client, _signal, topicId) =>
  client.topic(topicId),
);

export const [, useNewGroups] = query(
  (topicId: string, baseSha: string, headSha: string) =>
    [prefix, "new groups", topicId, baseSha, headSha] as const,
  (client, _signal, topicId) => client.groupChanges(topicId, false),
  never,
);

export const [, useMedia] = query(
  (topicId: string) => [prefix, "media", topicId] as const,
  (client, _signal, topicId) => client.media(topicId),
  { staleTime: 6 * 60 * 60 * 1000 },
);

export const [changesQuery, useChanges] = query(
  keys.changes,
  (client, _signal, topicId, scope) => client.changes(topicId, scope),
  always,
);

export const [fileDiffQuery, useFileDiff] = query(
  (topicId: string, scope: ChangeScope, path: string, comment?: string) =>
    [...keys.topic(topicId), "diff", scope, path, comment ?? null] as const,
  (client, signal, topicId, scope, path, comment?) =>
    client.fileDiff(topicId, { scope, path, comment }, signal),
  always,
);

export const [, useChangeSamples] = query(
  (topicId: string) => [...keys.topic(topicId), "samples"] as const,
  (client, _signal, topicId) => client.changeSamples(topicId),
);

export const [, useTree] = query(
  (topicId: string) => [...keys.topic(topicId), "tree"] as const,
  async (client, _signal, topicId) => {
    const { paths } = await client.tree(topicId);
    return paths;
  },
  always,
);

export const [, useFile] = query(
  (topicId: string, path: string) => [...keys.topic(topicId), "file", path] as const,
  (client, _signal, topicId, path) => client.file(topicId, path),
  always,
);

export const [, useCommit] = query(
  (topicId: string, sha: string) => [prefix, "commit", topicId, sha] as const,
  (client, _signal, topicId, sha) => client.commitDetail(topicId, sha),
  never,
);

export const [, useDeliveries] = query(
  (topicId: string) => [...keys.topic(topicId), "deliveries"] as const,
  async (client, _signal, topicId) => {
    const { deliveries } = await client.deliveries(topicId);
    return deliveries;
  },
);

export const [, useCanPull] = query(
  (topicId: string, headSha: string) => [...keys.canPull(topicId), headSha] as const,
  async (client, _signal, topicId, _headSha) => {
    const { waiting } = await client.canPull(topicId);
    return waiting;
  },
);
