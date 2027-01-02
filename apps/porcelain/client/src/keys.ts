import type { ChangeScope } from "@porcelain/contracts";
import { prefix } from "./product.ts";

export const keys = {
  news: [prefix, "news"],
  settings: [prefix, "settings"],
  phone: (language: string) => [prefix, "phone", language] as const,
  computers: [prefix, "computers"],
  projects: [prefix, "projects"],
  code: (projectId: string) => [prefix, "code", projectId] as const,
  patterns: (projectId: string) => [prefix, "patterns", projectId] as const,
  patternFiles: (projectId: string) => [prefix, "pattern file", projectId] as const,
  threadStarter: (projectId: string) => [prefix, "thread starter", projectId] as const,
  everyUnreviewed: [prefix, "unreviewed"],
  unreviewed: (projectId: string) => [prefix, "unreviewed", projectId] as const,
  topics: [prefix, "topics"],
  everyCanPull: [prefix, "can pull"],
  canPull: (topicId: string) => [prefix, "can pull", topicId] as const,
  everyTopic: [prefix, "topic"],
  topic: (topicId: string) => [prefix, "topic", topicId] as const,
  detail: (topicId: string) => [prefix, "topic", topicId, "detail"] as const,
  changes: (topicId: string, scope: ChangeScope) =>
    [prefix, "topic", topicId, "changes", scope] as const,
} as const;
