import type { ChangeScope } from "@porcelain/contracts";
import { prefix, query } from "../../product.ts";
import { keys } from "../../keys.ts";

const always = { staleTime: 0 } as const;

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
  { staleTime: Infinity },
);
