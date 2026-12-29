import { citedLookChoice, type citedLooks, useCitedFile } from "@porcelain/client";
import type { LineRange } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  BottomRoom,
  Segments,
  Skeleton,
  Strip,
  View,
  Words,
  type CitedLines,
} from "../../ui/index.ts";
import { OrLinesBar } from "../comments/chosen-lines.tsx";
import type { Target } from "../topic/place.ts";
import { PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";

export function CitedCode({
  topicId,
  citation,
  note,
  tone,
  room,
}: {
  topicId: string;
  citation: LineRange;
  note: string;
  tone: CitedLines["tone"];
  room: boolean;
}) {
  const { t } = useLanguage();
  const { path } = citation;
  const { changed, waiting } = useCitedFile(topicId, path);
  const [look, setLook] = useState<(typeof citedLooks)[number]>("diff");
  const cited: CitedLines = { ...citation, note, tone };
  return (
    <>
      <PathLine path={path}>
        {changed ? <Segments {...citedLookChoice(t)} value={look} onChange={setLook} /> : null}
      </PathLine>
      {note ? (
        <Strip look={tone}>
          <View fill>
            <Words size="small">{note}</Words>
          </View>
        </Strip>
      ) : null}
      <View fill>
        {waiting ? (
          <Skeleton label={t("phone.loading")} />
        ) : changed && look === "diff" ? (
          <FileDiff topicId={topicId} scope="topic" path={path} cited={cited} room={room} />
        ) : (
          <FileText topicId={topicId} path={path} cited={cited} room={room} />
        )}
      </View>
    </>
  );
}

export function CitedFile({
  topicId,
  target: { from, to },
  path,
}: {
  topicId: string;
  target: Target;
  path: string;
}) {
  if (from) {
    return (
      <View fill>
        <CitedCode
          topicId={topicId}
          citation={{ path, startLine: from, endLine: to ?? from }}
          note=""
          tone="celadon"
          room={false}
        />
        <OrLinesBar>
          <BottomRoom />
        </OrLinesBar>
      </View>
    );
  }
  return (
    <>
      <PathLine path={path} />
      <View fill>
        <FileText topicId={topicId} path={path} cited={undefined} room={false} />
      </View>
      <OrLinesBar>
        <BottomRoom />
      </OrLinesBar>
    </>
  );
}
