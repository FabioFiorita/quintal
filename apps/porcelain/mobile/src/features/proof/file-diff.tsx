import { type Patched, patchedFile, useDiffTokens, useFileDiff } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import type { Span } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { CodeList, diffItems, Quiet, type CitedLines } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Loaded } from "../loaded.tsx";

export function FileDiff({
  topicId,
  scope,
  path,
  cited,
  room,
}: {
  topicId: string;
  scope: ChangeScope;
  path: string;
  cited?: CitedLines | undefined;
  room: boolean;
}) {
  const { t } = useLanguage();
  return (
    <Loaded query={useFileDiff(topicId, scope, path)}>
      {(diff) => {
        const shown = patchedFile(path, diff);
        if ("unshown" in shown) return <Quiet title={t(shown.unshown)} />;
        return <Hunks patched={shown.patched} cited={cited} room={room} />;
      }}
    </Loaded>
  );
}

export function Hunks({
  patched,
  cited,
  room,
}: {
  patched: Patched;
  cited?: CitedLines | undefined;
  room: boolean;
}) {
  const { t } = useLanguage();
  const { unmodified } = useCounts();
  const [opened, setOpened] = useState<readonly Span[]>([]);
  const { path, hunks, after } = patched;
  const tokens = useDiffTokens(patched);
  if (hunks.length === 0 && !cited) return <Quiet title={t("diff.nothing")} />;
  return (
    <CodeList
      key={cited ? `${path} ${cited.startLine}` : path}
      label={path}
      items={diffItems({ hunks, after, opened, ...tokens, cited })}
      gapLabel={unmodified}
      onGap={after === null ? undefined : (gap) => setOpened([...opened, gap])}
      room={room}
    />
  );
}
