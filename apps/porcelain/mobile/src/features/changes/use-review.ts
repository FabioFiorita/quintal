import {
  type FileGroup,
  reviewOf,
  type shownFiles,
  useChanges,
  useReviewFiles,
  useTopic,
  useUnfolded,
} from "@porcelain/client";
import type { ChangedFile, ChangeScope } from "@porcelain/contracts";
import { useState } from "react";
import { changesOrder, useChangesOrder } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { usePlace } from "../topic/place.ts";

const nothing = { claims: [], evidence: [] };

export function useReview(scope: ChangeScope) {
  const { topicId, target, beside } = usePlace();
  const [find, search] = useState("");
  const [shown, show] = useState<(typeof shownFiles)[number]>("all");
  const order = useChangesOrder() ?? "related";
  const { unfolded, fold } = useUnfolded();
  const { data: detail } = useTopic(topicId);
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const made = reviewOf(useLanguage(), detail ?? nothing, query.data, {
    order,
    shown,
    find,
    open: beside ? target.path : undefined,
    unfolded,
  });
  const mark = (files: readonly ChangedFile[], reviewed: boolean) =>
    review.mutate({ files, reviewed });
  return {
    ...made,
    query,
    changed: query.data?.files ?? [],
    scope,
    find,
    search,
    shown,
    show,
    order,
    organize: (next: typeof order) => void changesOrder.save(next),
    fold,
    problem: review.error,
    mark,
    reset: () => mark(made.marked, false),
    finish: ({ every }: FileGroup) =>
      mark(
        every.filter(({ reviewed }) => !reviewed),
        true,
      ),
  };
}

export type Review = ReturnType<typeof useReview>;
