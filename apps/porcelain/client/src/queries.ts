import type { ChangeScope } from "@porcelain/contracts";
import { query } from "./product.ts";

export const keys = {
  machine: ["machine"],
  projects: ["projects"],
  topics: ["topics"],
  conversations: ["conversation"],
  conversation: (projectId: string) => ["conversation", projectId] as const,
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

export const [, useTopics] = query(keys.topics, async (client) => {
  const { topics } = await client.topics();
  return topics;
});

export const [, useConversation] = query(
  (projectId: string, topicId: string | undefined) =>
    [...keys.conversation(projectId), topicId ?? null] as const,
  (client, _signal, projectId, topicId) => client.conversation(projectId, topicId),
  always,
);

export const [, useProjectFile] = query(
  (projectId: string, path: string, commit: string | undefined) =>
    ["project file", projectId, path, commit ?? null] as const,
  (client, _signal, projectId, path, commit) => client.projectFile(projectId, path, commit),
  always,
);

export const [, useProjectCommit] = query(
  (projectId: string, sha: string) => ["project commit", projectId, sha] as const,
  (client, _signal, projectId, sha) => client.projectCommit(projectId, sha),
  never,
);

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
