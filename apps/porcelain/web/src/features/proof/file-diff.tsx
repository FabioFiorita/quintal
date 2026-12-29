import {
  diffLooks,
  type Patched,
  patchedFile,
  patchedSince,
  sinceWords,
  useDiffTokens,
  useFileDiff,
} from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { ReturnToFile } from "@/features/topic/kept-scroll.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useLineComments } from "@/features/comments/line-comments.tsx";
import type { CitedLines } from "@/ui/code/citation.tsx";
import { DiffView, type DiffLayout, type LineNotes } from "@/ui/code/diff-view.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";

const layouts = ["unified", "split"] as const satisfies DiffLayout[];

function useLayout() {
  const [layout, setLayout] = useKept<DiffLayout>("porcelain.diff", layouts);
  const desk = useMediaQuery("(min-width: 1180px)");
  const roomy = useTwoPanes() && desk;
  return { layout: roomy ? layout : "unified", setLayout, roomy } as const;
}

export function LayoutChoice() {
  const { t } = useLanguage();
  const { layout, setLayout, roomy } = useLayout();
  if (!roomy) return null;
  return (
    <Segments
      label={t("diff.layout")}
      value={layout}
      onChange={setLayout}
      options={[
        { value: "unified", label: t("diff.unified") },
        { value: "split", label: t("diff.split") },
      ]}
    />
  );
}

type Look = (typeof diffLooks)[number];

export function useSince(scope: ChangeScope, path: string, startsWhole: boolean) {
  const { topicId, place } = usePlace();
  const [chosen, choose] = useState<{ at: string; look: Look }>();
  const { data } = useFileDiff(topicId, scope, path, place.comment);
  const since = data && patchedSince(path, data);
  if (!since) return undefined;
  const at = `${path} ${place.comment}`;
  const look = chosen?.at === at ? chosen.look : startsWhole ? "whole" : "since";
  return { ...since, look, onLook: (next: Look) => choose({ at, look: next }) };
}

export function SinceChoice({ from, look, onLook }: NonNullable<ReturnType<typeof useSince>>) {
  const { t } = useLanguage();
  return (
    <div className="flex shrink-0 border-b bg-sunk px-4 py-1.5">
      <Segments {...sinceWords(t, from)} value={look} onChange={onLook} />
    </div>
  );
}

export function FileDiff({
  scope,
  path,
  cited,
  since,
}: {
  scope: ChangeScope;
  path: string;
  cited?: CitedLines | undefined;
  since?: Patched | undefined;
}) {
  const { t } = useLanguage();
  const { topicId, place } = usePlace();
  return (
    <Loaded query={useFileDiff(topicId, scope, path, place.comment)}>
      {(diff) => {
        const shown = since ? { patched: since } : patchedFile(path, diff);
        return "patched" in shown ? (
          <CommentedHunks
            key={`${path} ${since !== undefined}`}
            patched={shown.patched}
            oldPath={diff.file.oldPath}
            scope={scope}
            cited={cited}
          />
        ) : (
          <Quiet title={t(shown.unshown)} />
        );
      }}
    </Loaded>
  );
}

interface HunksProps {
  patched: Patched;
  cited?: CitedLines | undefined;
}

function CommentedHunks({
  patched,
  oldPath,
  scope,
  cited,
}: HunksProps & { oldPath: string | null; scope: ChangeScope }) {
  const notes = useLineComments(patched, oldPath, scope);
  const { topicId } = usePlace();
  return (
    <>
      <Hunks patched={patched} cited={cited} notes={notes} />
      <ReturnToFile topicId={topicId} path={patched.path} />
    </>
  );
}

export function Hunks({ patched, cited, notes }: HunksProps & { notes?: LineNotes }) {
  const { t } = useLanguage();
  const { unmodified } = useCounts();
  const { layout } = useLayout();
  const tokens = useDiffTokens(patched);
  const { path, hunks, after } = patched;
  if (hunks.length === 0 && !cited && !notes?.shown.length)
    return <Quiet title={t("diff.nothing")} />;
  return (
    <DiffView
      key={path}
      hunks={hunks}
      after={after}
      {...tokens}
      layout={layout}
      cited={cited}
      gapLabel={unmodified}
      notes={notes}
    />
  );
}
