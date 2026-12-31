import { isArchived } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";

export const newest = (topics: readonly ListedTopic[]) =>
  topics
    .filter((topic) => !isArchived(topic))
    .sort((one, other) => other.updatedAt.localeCompare(one.updatedAt))[0];
