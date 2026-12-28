import { type Patched, patchedFile, useDiffTokens, useFileDiff } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { useTwoPanes } from "@/features/topic/panes.ts";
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

export function FileDiff({
  scope,
  path,
  cited,
}: {
  scope: ChangeScope;
  path: string;
  cited?: CitedLines | undefined;
}) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  return (
    <Loaded query={useFileDiff(topicId, scope, path)}>
      {(diff) => {
        const shown = patchedFile(path, diff);
        return "patched" in shown ? (
          <CommentedHunks
            key={path}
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
  return <Hunks patched={patched} cited={cited} notes={notes} />;
}

export function Hunks({ patched, cited, notes }: HunksProps & { notes?: LineNotes }) {
  const { t } = useLanguage();
  const { unmodified } = useCounts();
  const { layout } = useLayout();
  const tokens = useDiffTokens(patched);
  const { path, hunks, after } = patched;
  if (hunks.length === 0 && !cited) return <Quiet title={t("diff.nothing")} />;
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
