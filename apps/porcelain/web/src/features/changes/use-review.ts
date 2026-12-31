import {
  type FileGroup,
  orders,
  reviewOf,
  shownFiles,
  useChanges,
  useIsComputerOff,
  useReadAhead,
  useReviewFiles,
  useTopic,
  waitingInFiles,
} from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { useUnfolded } from "@/features/topic/kept-place.ts";
import { useWide } from "@/features/topic/panes.ts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { keptIn, useKept } from "@/ui/hooks/use-kept.ts";

const kept = { order: "porcelain.changes", shown: "porcelain.changes.shown" } as const;

export const keptView = () => ({
  order: keptIn(kept.order, orders),
  shown: keptIn(kept.shown, shownFiles),
});

const leftIn = ({ every }: FileGroup) => every.filter(({ reviewed }) => !reviewed);

const nothing = { claims: [], evidence: [], comments: [], explainers: [] };

export function useReview() {
  const { topicId, place, show, pick, closeProof } = usePlace();
  const wide = useWide();
  const scope = place.scope ?? "topic";
  const [order, setOrder] = useKept(kept.order, orders);
  const [shown, setShown] = useKept(kept.shown, shownFiles);
  const { unfolded, fold } = useUnfolded(topicId);
  const { data: detail } = useTopic(topicId);
  const query = useChanges(topicId, scope);
  const isOff = useIsComputerOff(topicId);
  const review = useReviewFiles(topicId, scope);
  const ahead = useReadAhead(topicId, scope);
  const about = detail ?? nothing;
  const language = useLanguage();
  const { all, files, ...made } = reviewOf(language, about, query.data, {
    order,
    shown,
    find: place.find ?? "",
    open: place.path,
    unfolded,
  });
  const shows = shownIn(place);
  const isElsewhere = about.explainers.length > 0 || !["briefing", undefined].includes(shows);
  const at = files.findIndex(({ path }) => path === (place.path ?? files[0]?.path));
  const open =
    (shows === "path" ? all.find(({ path }) => path === place.path) : undefined) ??
    (isElsewhere || !(wide || place.proof) ? undefined : (files[0] ?? made.groups[0]?.files[0]));
  const openGroup = made.groupAt(open?.path);

  const mark = (some: readonly ChangedFile[], reviewed: boolean) =>
    review.mutate({ files: some, reviewed });
  const go = (file: ChangedFile | undefined) => {
    if (file) pick({ proof: place.proof, path: file.path });
  };
  const markAndGo = (some: readonly ChangedFile[], after: string) => {
    mark(some, true);
    const next = made.nextAfter(after, some);
    if (next) go(next);
    else if (!wide) closeProof();
  };
  const finish = (group: FileGroup) => {
    const waiting = leftIn(group);
    if (open && group.key === openGroup?.key) markAndGo(waiting, open.path);
    else mark(waiting, true);
  };

  return {
    ...made,
    ...waitingInFiles(language, query.data, about.comments),
    changed: all,
    query,
    isAway: isOff && !query.data,
    scope,
    order,
    setOrder,
    shown,
    setShown,
    fold,
    open,
    openGroup,
    find: place.find,
    problem: review.error,
    mark,
    reset: () => mark(made.marked, false),
    openFile: ({ path }: ChangedFile) => show({ path }),
    pointAt: ({ path }: ChangedFile) => ahead.readPointedAt(path),
    readNearby: () => {
      if (!open) return;
      const nearby = [
        files[at + 1],
        files[at + 2],
        files[at - 1],
        made.nextAfter(open.path),
        openGroup && made.nextAfter(open.path, leftIn(openGroup)),
      ];
      ahead.readNearby(nearby.flatMap((file) => (file ? [file.path] : [])));
    },
    previous: at > 0 ? () => go(files[at - 1]) : undefined,
    next: at < files.length - 1 ? () => go(files[at + 1]) : undefined,
    toggle: () => {
      if (!open) return;
      if (open.reviewed) mark([open], false);
      else markAndGo([open], open.path);
    },
    finishGroup: openGroup && !openGroup.done ? () => finish(openGroup) : undefined,
    finish,
  };
}

export type Review = ReturnType<typeof useReview>;
