import type { ChangeScope } from "@porcelain/contracts";
import { query } from "./product.ts";

export const keys = {
  machine: ["machine"],
  projects: ["projects"],
  samples: (projectId: string) => ["samples", projectId] as const,
  topics: ["topics"],
  canPull: (topicId: string) => ["can pull", topicId] as const,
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

export const [topicQuery, useTopic] = query(
  (topicId: string) => [...keys.topic(topicId), "detail"] as const,
  (client, _signal, topicId) => client.topic(topicId),
);

export const [, useNewGroups] = query(
  (topicId: string, baseSha: string, headSha: string) =>
    ["new groups", topicId, baseSha, headSha] as const,
  (client, _signal, topicId) => client.groupChanges(topicId, false),
  never,
);

export const [, useMedia] = query(
  (topicId: string) => ["media", topicId] as const,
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
  (topicId: string, sha: string) => ["commit", topicId, sha] as const,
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
