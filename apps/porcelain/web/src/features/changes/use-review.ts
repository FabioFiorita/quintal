import {
  arrange,
  drawn,
  nextToReview,
  orders,
  shownFiles,
  useChanges,
  useReviewFiles,
  useUnfolded,
} from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useKept } from "@/ui/hooks/use-kept.ts";

export function useReview() {
  const { topicId, place, show, pick, closeProof } = usePlace();
  const wide = useTwoPanes();
  const scope = place.scope ?? "topic";
  const [order, setOrder] = useKept("porcelain.changes", orders);
  const [shown, setShown] = useKept("porcelain.changes.shown", shownFiles);
  const { unfolded, fold } = useUnfolded();
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const all = query.data?.files ?? [];
  const waits = order === "related" && query.data?.related === null;
  const groups = query.data
    ? arrange(query.data, {
        order: waits ? "folders" : order,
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
  const left = all.filter(({ reviewed }) => !reviewed).length;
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
    left,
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
