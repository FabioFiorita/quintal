import {
  type FileGroup,
  reviewOf,
  type shownFiles,
  useChanges,
  useIsComputerOff,
  useReviewFiles,
  useTopic,
  useUnfolded,
  waitingInFiles,
} from "@porcelain/client";
import type { ChangedFile, ChangeScope } from "@porcelain/contracts";
import { useState } from "react";
import { changesOrder, useChangesOrder } from "../../kept.ts";
import { useLanguage } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

const nothing = { claims: [], evidence: [], comments: [] };

export function useReview(scope: ChangeScope) {
  const { topicId, target } = usePlace();
  const [find, search] = useState("");
  const [shown, show] = useState<(typeof shownFiles)[number]>("all");
  const order = useChangesOrder() ?? "related";
  const { unfolded, fold } = useUnfolded();
  const { data: detail } = useTopic(topicId);
  const query = useChanges(topicId, scope);
  const isOff = useIsComputerOff(topicId);
  const review = useReviewFiles(topicId, scope);
  const language = useLanguage();
  const about = detail ?? nothing;
  const made = reviewOf(language, about, query.data, {
    order,
    shown,
    find,
    open: target.path,
    unfolded,
  });
  const mark = (files: readonly ChangedFile[], reviewed: boolean) =>
    review.mutate({ files, reviewed });
  return {
    ...made,
    ...waitingInFiles(language, query.data, about.comments),
    query,
    isAway: isOff && !query.data,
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
