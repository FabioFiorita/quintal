import { useFileDiff } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import type { CitedLines } from "@/ui/code/citation.tsx";
import { DiffView, type DiffLayout } from "@/ui/code/diff-view.tsx";
import { parsePatch, type Hunk } from "@/ui/code/patch.pure.ts";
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
      {({ file, patch, before, after, tooLarge }) => {
        if (tooLarge) return <Quiet title={t("failure.tooLarge")} />;
        if (file.binary) return <Quiet title={t("failure.binary")} />;
        return (
          <Hunks
            path={path}
            hunks={parsePatch(patch)[0]?.hunks ?? []}
            before={before}
            after={after}
            cited={cited}
          />
        );
      }}
    </Loaded>
  );
}

export function Hunks({
  path,
  hunks,
  before,
  after,
  cited,
}: {
  path: string;
  hunks: readonly Hunk[];
  before: string | null;
  after: string | null;
  cited?: CitedLines | undefined;
}) {
  const { t } = useLanguage();
  const { unmodified } = useCounts();
  const { layout } = useLayout();
  if (hunks.length === 0 && !cited) return <Quiet title={t("diff.nothing")} />;
  return (
    <DiffView
      key={path}
      path={path}
      hunks={hunks}
      before={before}
      after={after}
      layout={layout}
      cited={cited}
      gapLabel={unmodified}
    />
  );
}
