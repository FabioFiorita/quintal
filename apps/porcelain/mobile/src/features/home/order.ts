import type { ListedTopic } from "@porcelain/contracts";

export const waitingIn = ({ claims }: Pick<ListedTopic, "claims">) =>
  claims.unchecked + claims.stale;

const needsReview = (topic: ListedTopic) =>
  topic.status !== "closed" && waitingIn(topic) + topic.claims.doubt > 0;

const byNewest = (one: ListedTopic, other: ListedTopic) =>
  other.updatedAt.localeCompare(one.updatedAt);

export const inReviewOrder = (topics: readonly ListedTopic[]) =>
  [...topics].sort(
    (one, other) => Number(needsReview(other)) - Number(needsReview(one)) || byNewest(one, other),
  );

export const newest = (topics: readonly ListedTopic[]) => [...topics].sort(byNewest)[0];
