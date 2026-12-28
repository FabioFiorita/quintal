import { useChanges, useReviewFiles } from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { usePlace } from "@/features/topic/place.ts";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { arrange, nextToReview, orders, shownFiles } from "./arrange.ts";

export function useReview() {
  const { topicId, place, show, pick, closeProof } = usePlace();
  const wide = useMediaQuery("(min-width: 900px)");
  const scope = place.scope ?? "topic";
  const [order, setOrder] = useKept("porcelain.changes", orders);
  const [shown, setShown] = useKept("porcelain.changes.shown", shownFiles);
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const all = query.data?.files ?? [];
  const groups = query.data
    ? arrange(query.data, { order, shown, find: place.find ?? "", open: place.path })
    : [];
  const files = groups.flatMap((group) => group.files);
  const open =
    all.find(({ path }) => path === place.path) ?? (wide || place.proof ? files[0] : undefined);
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
    files,
    open,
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
