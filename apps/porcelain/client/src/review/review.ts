import { reviewSet, type ChangedFile, type Changes, type TopicDetail } from "@porcelain/contracts";
import {
  arrange,
  drawn,
  groupProgress,
  nextToReview,
  sortedBy,
  type FileGroup,
  type Order,
  type shownFiles,
} from "./arrange.ts";
import { attach, type Attached } from "./attach.ts";
import { reviewWords } from "./related.ts";

export function reviewOf(
  language: Parameters<typeof reviewWords>[0],
  { claims, evidence }: Pick<TopicDetail, "claims" | "evidence">,
  changes: Changes | undefined,
  {
    order,
    shown,
    find,
    open,
    unfolded,
  }: {
    order: Order;
    shown: (typeof shownFiles)[number];
    find: string;
    open: string | undefined;
    unfolded: ReadonlySet<string>;
  },
) {
  const all = changes?.files ?? [];
  const byChange = order === "related" && Boolean(changes?.related);
  const sorted = changes ? sortedBy(changes, order) : [];
  const set = reviewSet(all);
  const attachedTo = attach({ claims, evidence }, sorted);
  const groups = arrange(sorted, { shown, find, open, unfolded });
  const files = drawn(groups);
  const groupAt = (path: string | undefined): FileGroup | undefined =>
    groups.find((group) => group.files.some((file) => file.path === path));
  const inOrder: Attached = {
    claims,
    evidence: [...sorted.map(({ key }) => key), undefined].flatMap(
      (key) => attachedTo(key).evidence,
    ),
  };
  return {
    left: set.left,
    all,
    marked: all.filter(({ reviewed, returned }) => reviewed || returned),
    byChange,
    groups,
    files,
    attachedTo,
    inOrder,
    words: reviewWords(language, set, byChange ? groupProgress(sorted) : undefined),
    progress: { done: set.inReview.length - set.left, total: set.inReview.length },
    groupAt,
    nextAfter: (path: string, marked?: readonly ChangedFile[]) => nextToReview(files, path, marked),
  };
}
