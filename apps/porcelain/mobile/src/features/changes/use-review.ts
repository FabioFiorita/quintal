import {
  arrange,
  drawn,
  nextToReview,
  reviewSet,
  reviewWords,
  useChanges,
  useReviewFiles,
  useUnfolded,
  type shownFiles,
} from "@porcelain/client";
import type { ChangedFile, ChangeScope } from "@porcelain/contracts";
import { changesOrder, supportingFiles, useChangesOrder, useSupportingFiles } from "../../kept.ts";
import { useLanguage } from "../../language.ts";

export function useReview(topicId: string, scope: ChangeScope, open?: string) {
  const language = useLanguage();
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const order = useChangesOrder() ?? "claims";
  const supporting = useSupportingFiles() ?? "hidden";
  const { unfolded, fold } = useUnfolded();
  const all = query.data?.files ?? [];
  const set = reviewSet(all, supporting);
  const waits = order === "related" && query.data?.related === null;
  const groupsShown = (shown: (typeof shownFiles)[number]) =>
    query.data
      ? arrange(query.data, {
          order: waits ? "folders" : order,
          hides: set.hides,
          shown,
          find: "",
          open,
          unfolded,
        })
      : [];
  const groups = groupsShown("all");
  return {
    query,
    all,
    ...set,
    words: reviewWords(language, set),
    toggleSupporting: () => void supportingFiles.save(set.hides ? "shown" : "hidden"),
    order,
    organize: (next: typeof order) => void changesOrder.save(next),
    groupsShown,
    fold,
    relatedTitle:
      order === "related" && !waits
        ? groups.find(({ files }) => files.some(({ path }) => path === open))?.title
        : undefined,
    problem: review.error,
    nextAfter: (path: string) => nextToReview(drawn(groups), path),
    mark: (files: readonly ChangedFile[], reviewed: boolean) =>
      review.mutate({
        files: files.map(({ path, fingerprint }) => ({ path, fingerprint })),
        reviewed,
      }),
  };
}

export type Review = ReturnType<typeof useReview>;
