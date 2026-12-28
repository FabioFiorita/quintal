import type { ChangedFile, Changes, TopicDetail } from "@porcelain/contracts";
import {
  arrange,
  drawn,
  groupProgress,
  inReviewOf,
  nextToReview,
  reviewSet,
  sortedBy,
  type FileGroup,
  type Order,
  type shownFiles,
  type supportingChoices,
} from "./arrange.ts";
import { attach, type Home } from "./attach.ts";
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
    unfolded,
  }: {
    order: Order;
    supporting: (typeof supportingChoices)[number];
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
    unfolded: ReadonlySet<string>;
  },
) {
  const all = changes?.files ?? [];
  const byChange = order === "related" && Boolean(changes?.related);
  const sorted = changes ? sortedBy(changes, order) : [];
  const set = reviewSet(all, supporting);
  const attachedTo = attach({ claims, evidence }, sorted, set.hides);
  const groups = arrange(sorted, {
    hides: set.hides,
    shown,
    find,
    open,
    unfolded,
  });
  const files = drawn(groups);
  const groupAt = (path: string | undefined): FileGroup | undefined =>
    groups.find((group) => group.files.some((file) => file.path === path));
  const progress = byChange ? groupProgress(sorted, set.hides) : undefined;
  const homes: Home[] = [
    ...sorted.flatMap((group) => {
      const [file] = inReviewOf(group, set.hides);
      const { key, title } = group;
      return file ? [{ key, title, path: file.path, ...attachedTo(key) }] : [];
    }),
    { key: "whole", title: "", path: undefined, ...attachedTo(undefined) },
  ];
  return {
    ...set,
    all,
    marked: all.filter(({ reviewed }) => reviewed),
    byChange,
    groups,
    files,
    attachedTo,
    homes,
    changes: progress?.total ?? set.inReview.length,
    words: reviewWords(language, set, progress),
    progress: { done: set.inReview.length - set.left, total: set.inReview.length },
    groupAt,
    nextAfter: (path: string, marked?: readonly ChangedFile[]) => nextToReview(files, path, marked),
  };
}
