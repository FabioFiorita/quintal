import type { ClaimStatus, ListedTopic } from "@porcelain/contracts";
import { countWords } from "../../words.ts";

const waits = ["doubt", "stale", "unchecked"] as const satisfies readonly ClaimStatus[];
const settled = new Set<ListedTopic["status"]>(["approved", "closed"]);

export const topicMark = ({ claims, answeredDoubts }: ListedTopic): ClaimStatus | undefined =>
  waits.find((status) => claims[status] > 0) ??
  (claims.proven > 0 && answeredDoubts === 0 ? "proven" : undefined);

export const waitsForReview = (topic: ListedTopic) =>
  !topic.draft && !settled.has(topic.status) && waits.some((status) => topic.claims[status] > 0);

export const isArchived = ({ archivedAt }: Pick<ListedTopic, "archivedAt">) => archivedAt !== null;

export const labelsIn = (topics: readonly Pick<ListedTopic, "labels">[]) =>
  [...new Set(topics.flatMap(({ labels }) => labels))].sort((a, b) => a.localeCompare(b));

export const toggled = (labels: readonly string[], label: string) =>
  labels.includes(label) ? labels.filter((one) => one !== label) : [...labels, label];

export const pullRequestState = ({ prState }: Pick<ListedTopic, "prState">, merged: boolean) =>
  merged ? "merged" : prState;

const hasNews = ({ news }: ListedTopic) =>
  news.asked.length + news.answered.length + news.failed.length > 0;

export function newsMarks(
  language: Parameters<typeof countWords>[0],
  topics: readonly ListedTopic[],
) {
  const counts = countWords(language);
  return (["asked", "answered", "failed"] as const).flatMap((kind) => {
    const ids = topics.flatMap(({ news }) => news[kind]);
    const [first] = ids;
    if (first === undefined) return [];
    const said = { asked: "asked", answered: "new", failed: "unsent" } as const;
    return [{ kind, first, words: counts.comments(said[kind], ids.length) }];
  });
}

function inReadingOrder(topics: readonly ListedTopic[]) {
  const ids = new Set(topics.map(({ id }) => id));
  const followers = Map.groupBy(topics, ({ after }) => (after && ids.has(after) ? after : null));
  const ordered = new Set<ListedTopic>();
  const add = (topic: ListedTopic) => {
    if (ordered.has(topic)) return;
    ordered.add(topic);
    followers.get(topic.id)?.forEach(add);
  };
  followers.get(null)?.forEach(add);
  topics.forEach(add);
  return [...ordered];
}

export const reviewFirst = (topics: readonly ListedTopic[]) => {
  const waiting = topics.filter(waitsForReview);
  return inReadingOrder([
    ...waits.flatMap((status) => waiting.filter((topic) => topicMark(topic) === status)),
    ...topics.filter((topic) => !waitsForReview(topic) && !topic.draft),
    ...topics.filter(({ draft }) => draft),
  ]);
};

const needsYou = (topic: ListedTopic) => waitsForReview(topic) || hasNews(topic);

export function inbox(topics: readonly ListedTopic[], justArchived?: string) {
  const ordered = reviewFirst(topics);
  const listed = ordered.filter((topic) => !isArchived(topic) || topic.id === justArchived);
  return {
    needsYou: listed.filter(needsYou),
    others: listed.filter((topic) => !needsYou(topic)),
    archived: ordered.filter((topic) => !listed.includes(topic)),
  };
}

export function nextToReview(topics: readonly ListedTopic[], topicId: string) {
  const ordered = reviewFirst(topics);
  const at = ordered.findIndex(({ id }) => id === topicId);
  const project = ordered[at]?.projectId;
  return [...ordered.slice(at + 1), ...ordered.slice(0, Math.max(0, at))].find(
    (topic) =>
      topic.projectId === project &&
      !topic.draft &&
      !topic.started &&
      !topic.merged &&
      !isArchived(topic) &&
      !settled.has(topic.status),
  );
}
