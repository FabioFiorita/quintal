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
import { changesOrder, supportingFiles, useChangesOrder, useSupportingFiles } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { usePlace } from "../topic/place.ts";

const nothing = { claims: [], evidence: [] };

export function useReview(scope: ChangeScope) {
  const { topicId, target, beside } = usePlace();
  const [find, search] = useState("");
  const [shown, show] = useState<(typeof shownFiles)[number]>("all");
  const order = useChangesOrder() ?? "related";
  const supporting = useSupportingFiles() ?? "hidden";
  const { unfolded, fold } = useUnfolded();
  const { data: detail } = useTopic(topicId);
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const made = reviewOf(useLanguage(), detail ?? nothing, query.data, {
    order,
    supporting,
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
    scope,
    find,
    search,
    shown,
    show,
    order,
    organize: (next: typeof order) => void changesOrder.save(next),
    support: (next: typeof supporting) => void supportingFiles.save(next),
    fold,
    problem: review.error,
    mark,
    reset: () => mark(made.marked, false),
    finish: ({ inReview }: FileGroup) =>
      mark(
        inReview.filter(({ reviewed }) => !reviewed),
        true,
      ),
  };
}

export type Review = ReturnType<typeof useReview>;
