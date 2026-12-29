import { type Patched, patchedFile, useDiffTokens, useFileDiff } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import type { Span } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { type CitedLines, CodeList, type CodeNote, diffItems } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { useLineNotes } from "../comments/line-notes.ts";
import { Loaded, NothingHere } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function FileDiff({
  topicId,
  scope,
  path,
  cited,
  since,
}: {
  topicId: string;
  scope: ChangeScope;
  path: string;
  cited?: CitedLines | undefined;
  since?: Patched | undefined;
}) {
  const { t } = useLanguage();
  const { comment } = usePlace().target;
  return (
    <Loaded query={useFileDiff(topicId, scope, path, comment)}>
      {(diff) => {
        const shown = since ? { patched: since } : patchedFile(path, diff);
        if ("unshown" in shown) return <NothingHere title={t(shown.unshown)} />;
        return <DiffWithNotes patched={shown.patched} scope={scope} cited={cited} />;
      }}
    </Loaded>
  );
}

function DiffWithNotes({
  scope,
  ...shown
}: {
  patched: Patched;
  scope: ChangeScope;
  cited: CitedLines | undefined;
}) {
  return <Hunks {...shown} {...useLineNotes(shown.patched, scope)} />;
}

export function Hunks({
  patched,
  cited,
  notes = [],
  list,
}: {
  patched: Patched;
  cited?: CitedLines | undefined;
  notes?: readonly CodeNote[];
  list?: ReturnType<typeof useLineNotes>["list"];
}) {
  const { t } = useLanguage();
  const { unmodified } = useCounts();
  const [opened, setOpened] = useState<readonly Span[]>([]);
  const { path, hunks, after } = patched;
  const tokens = useDiffTokens(patched);
  if (hunks.length === 0 && !cited && notes.length === 0)
    return <NothingHere title={t("diff.nothing")} />;
  return (
    <CodeList
      key={`${path} ${patched.whole !== undefined} ${cited?.side} ${cited?.startLine} ${list?.at}`}
      label={path}
      items={diffItems({ hunks, after, opened, ...tokens, cited, notes })}
      gapLabel={unmodified}
      onGap={after === null ? undefined : (gap) => setOpened([...opened, gap])}
      {...list}
    />
  );
}
