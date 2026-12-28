import {
  type FileGroup,
  orders,
  reviewOf,
  shownFiles,
  supportingChoices,
  useChanges,
  useReviewFiles,
  useTopic,
  useUnfolded,
} from "@porcelain/client";
import type { ChangedFile } from "@porcelain/contracts";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";

const nothing = { claims: [], evidence: [], explainers: [] };

export function useReview() {
  const { topicId, place, show, pick, closeProof } = usePlace();
  const wide = useTwoPanes();
  const scope = place.scope ?? "topic";
  const [order, setOrder] = useKept("porcelain.changes", orders);
  const [shown, setShown] = useKept("porcelain.changes.shown", shownFiles);
  const [supporting, setSupporting] = useKept("porcelain.changes.supporting", supportingChoices);
  const { unfolded, fold } = useUnfolded();
  const { data: detail } = useTopic(topicId);
  const query = useChanges(topicId, scope);
  const review = useReviewFiles(topicId, scope);
  const about = detail ?? nothing;
  const { all, files, ...made } = reviewOf(useLanguage(), about, query.data, {
    order,
    supporting,
    shown,
    find: place.find ?? "",
    open: place.path,
    unfolded,
  });
  const isElsewhere =
    about.explainers.length > 0 || place.claim || place.evidence || place.commit || place.path;
  const at = files.findIndex(({ path }) => path === (place.path ?? files[0]?.path));
  const shows = shownIn(place);
  const open =
    (shows === "path" ? all.find(({ path }) => path === place.path) : undefined) ??
    (isElsewhere || !(wide || place.proof) ? undefined : (files[0] ?? made.groups[0]?.files[0]));
  const openGroup = made.groupAt(open?.path);

  const mark = (some: readonly ChangedFile[], reviewed: boolean) =>
    review.mutate({ files: some, reviewed });
  const go = (file: ChangedFile | undefined) => {
    if (file) pick({ ...place, briefing: undefined, path: file.path });
  };
  const markAndGo = (some: readonly ChangedFile[], after: string) => {
    mark(some, true);
    const next = made.nextAfter(after, some);
    if (next) go(next);
    else if (!wide) closeProof();
  };
  const finish = (group: FileGroup) => {
    const waiting = group.inReview.filter(({ reviewed }) => !reviewed);
    if (open && group.key === openGroup?.key) markAndGo(waiting, open.path);
    else mark(waiting, true);
  };

  return {
    ...made,
    query,
    scope,
    order,
    setOrder,
    shown,
    setShown,
    supportingChoice: supporting,
    setSupporting,
    toggleSupporting: () => setSupporting(made.hides ? "shown" : "hidden"),
    fold,
    open,
    openGroup,
    searching: Boolean(place.find),
    problem: review.error,
    mark,
    reset: () => mark(made.marked, false),
    openFile: ({ path }: ChangedFile) => show({ claim: place.claim, cite: place.cite, path }),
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
