import { arrange, nextToReview, useChanges, useReviewFiles } from "@porcelain/client";
import type { ChangedFile, ChangeScope } from "@porcelain/contracts";

export function useReview(topicId: string, scope: ChangeScope) {
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const all = query.data?.files ?? [];
  const groupsShown = (shown: "all" | "left") =>
    query.data ? arrange(query.data, { order: "claims", shown, find: "", open: undefined }) : [];
  const inOrder = groupsShown("all").flatMap(({ files }) => files);
  return {
    query,
    all,
    left: all.filter(({ reviewed }) => !reviewed).length,
    groupsShown,
    problem: review.error,
    nextAfter: (path: string) => nextToReview(inOrder, path),
    mark: (files: readonly ChangedFile[], reviewed: boolean) =>
      review.mutate({
        files: files.map(({ path, fingerprint }) => ({ path, fingerprint })),
        reviewed,
      }),
  };
}
