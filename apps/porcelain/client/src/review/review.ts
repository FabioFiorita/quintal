import type { ChangedFile, Changes, TopicDetail } from "@porcelain/contracts";
import {
  arrange,
  drawn,
  groupProgress,
  nextToReview,
  reviewSet,
  sortedBy,
  type FileGroup,
  type Order,
  type shownFiles,
  type supportingChoices,
} from "./arrange.ts";
import { attach } from "./attach.ts";
import { reviewWords } from "./related.ts";

export function reviewOf(
  language: Parameters<typeof reviewWords>[0],
  { claims, evidence }: Pick<TopicDetail, "claims" | "evidence">,
  changes: Changes | undefined,
  {
    order,
    supporting,
    shown,
    find,
    open,
    claim,
    unfolded,
  }: {
    order: Order;
    supporting: (typeof supportingChoices)[number];
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
    claim: string | undefined;
    unfolded: ReadonlySet<string>;
  },
) {
  const all = changes?.files ?? [];
  const byChange = order === "related" && Boolean(changes?.related);
  const sorted = changes ? sortedBy(changes, order) : [];
  const set = reviewSet(all, supporting);
  const attached = attach({ claims, evidence }, sorted, set.hides);
  const groups = arrange(sorted, {
    hides: set.hides,
    shown,
    find,
    open,
    openGroup: attached.homeOf(claim),
    unfolded,
  });
  const files = drawn(groups);
  const groupAt = (path: string | undefined): FileGroup | undefined =>
    groups.find((group) => group.files.some((file) => file.path === path));
  return {
    ...set,
    all,
    byChange,
    groups,
    files,
    attachedTo: attached.to,
    words: reviewWords(language, set, byChange ? groupProgress(sorted, set.hides) : undefined),
    progress: { done: set.inReview.length - set.left, total: set.inReview.length },
    groupAt,
    nextAfter: (path: string, marked?: readonly ChangedFile[]) => nextToReview(files, path, marked),
  };
}
