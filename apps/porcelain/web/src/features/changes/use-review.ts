import {
  arrange,
  drawn,
  nextToReview,
  orders,
  reviewSet,
  reviewWords,
  shownFiles,
  supportingChoices,
  useChanges,
  useReviewFiles,
  useUnfolded,
} from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";

export function useReview() {
  const language = useLanguage();
  const { topicId, place, show, pick, closeProof } = usePlace();
  const wide = useTwoPanes();
  const scope = place.scope ?? "topic";
  const [order, setOrder] = useKept("porcelain.changes", orders);
  const [shown, setShown] = useKept("porcelain.changes.shown", shownFiles);
  const [supporting, setSupporting] = useKept("porcelain.changes.supporting", supportingChoices);
  const { unfolded, fold } = useUnfolded();
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const all = query.data?.files ?? [];
  const set = reviewSet(all, supporting);
  const waits = order === "related" && query.data?.related === null;
  const groups = query.data
    ? arrange(query.data, {
        order: waits ? "folders" : order,
        hides: set.hides,
        shown,
        find: place.find ?? "",
        open: place.path,
        unfolded,
      })
    : [];
  const files = drawn(groups);
  const open =
    all.find(({ path }) => path === place.path) ??
    (wide || place.proof ? (files[0] ?? groups[0]?.files[0]) : undefined);
  const at = files.findIndex(({ path }) => path === open?.path);

  const mark = (some: readonly ChangedFile[], reviewed: boolean) =>
    review.mutate({
      files: some.map(({ path, fingerprint }) => ({ path, fingerprint })),
      reviewed,
    });
  const go = (file: ChangedFile | undefined) => {
    if (file) pick({ ...place, path: file.path });
  };

  return {
    query,
    scope,
    order,
    setOrder,
    shown,
    setShown,
    groups,
    fold,
    files,
    open,
    relatedTitle:
      order === "related" && !waits
        ? groups.find((group) => group.files.some(({ path }) => path === open?.path))?.title
        : undefined,
    ...set,
    searching: Boolean(place.find),
    words: reviewWords(language, set),
    toggleSupporting: () => setSupporting(set.hides ? "shown" : "hidden"),
    problem: review.error,
    mark,
    openFile: ({ path }: ChangedFile) => show({ scope: place.scope, find: place.find, path }),
    previous: at > 0 ? () => go(files[at - 1]) : undefined,
    next: at < files.length - 1 ? () => go(files[at + 1]) : undefined,
    toggle: () => {
      if (!open) return;
      mark([open], !open.reviewed);
      if (open.reviewed) return;
      const next = nextToReview(files, open.path);
      if (next) go(next);
      else if (!wide) closeProof();
    },
  };
}
