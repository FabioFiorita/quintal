import type { ClaimStatus, ListedTopic } from "@porcelain/contracts";
import { countWords } from "./words.ts";

const waits = ["doubt", "stale", "unchecked"] as const satisfies readonly ClaimStatus[];
const settled = new Set<ListedTopic["status"]>(["approved", "closed"]);

export const topicMark = ({ claims }: ListedTopic): ClaimStatus | undefined =>
  waits.find((status) => claims[status] > 0) ?? (claims.proven > 0 ? "proven" : undefined);

export const waitsForReview = (topic: ListedTopic) =>
  !settled.has(topic.status) && waits.some((status) => topic.claims[status] > 0);

export const isArchived = ({ archivedAt }: Pick<ListedTopic, "archivedAt">) => archivedAt !== null;

export const hasNews = ({ news }: ListedTopic) => news.answered.length + news.failed.length > 0;

export function newsMarks(
  language: Parameters<typeof countWords>[0],
  topics: readonly ListedTopic[],
) {
  const counts = countWords(language);
  return (["answered", "failed"] as const).flatMap((kind) => {
    const ids = topics.flatMap(({ news }) => news[kind]);
    const [first] = ids;
    if (first === undefined) return [];
    const said = kind === "answered" ? "new" : "unsent";
    return [{ kind, first, words: counts.comments(said, ids.length) }];
  });
}

export const reviewFirst = (topics: readonly ListedTopic[]) => {
  const waiting = topics.filter(waitsForReview);
  return [
    ...waits.flatMap((status) => waiting.filter((topic) => topicMark(topic) === status)),
    ...topics.filter((topic) => !waitsForReview(topic)),
  ];
};
