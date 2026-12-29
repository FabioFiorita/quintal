import { citedLookChoice, type citedLooks, useChanges, useCitedFile } from "@porcelain/client";
import type { LineRange } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { type CitedLines, HomeIndicatorRoom, Segments, Strip, Text } from "../../ui/index.ts";
import { OrLinesBar } from "../comments/chosen-lines.tsx";
import { Loaded } from "../loaded.tsx";
import type { Target } from "../topic/place.ts";
import { PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";

export function CitedCode({
  topicId,
  citation,
  note,
  tone,
}: {
  topicId: string;
  citation: LineRange;
  note: string;
  tone: CitedLines["tone"];
}) {
  const { t } = useLanguage();
  const { path } = citation;
  const changes = useChanges(topicId, "topic");
  const { changed, waiting } = useCitedFile(topicId, path);
  const [look, setLook] = useState<(typeof citedLooks)[number]>("diff");
  const cited: CitedLines = { ...citation, note, tone };
  return (
    <>
      <PathLine path={path}>
        {changed ? (
          <View className="w-40">
            <Segments {...citedLookChoice(t)} value={look} onChange={setLook} />
          </View>
        ) : null}
      </PathLine>
      {note ? (
        <Strip tone={tone}>
          <View className="flex-1">
            <Text>{note}</Text>
          </View>
        </Strip>
      ) : null}
      <View className="flex-1">
        {waiting ? (
          <Loaded query={changes}>{() => null}</Loaded>
        ) : changed && look === "diff" ? (
          <FileDiff topicId={topicId} scope="topic" path={path} cited={cited} />
        ) : (
          <FileText topicId={topicId} path={path} cited={cited} />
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
      <View className="flex-1">
        <CitedCode
          topicId={topicId}
          citation={{ path, startLine: from, endLine: to ?? from }}
          note=""
          tone="celadon"
        />
        <OrLinesBar>
          <HomeIndicatorRoom />
        </OrLinesBar>
      </View>
    );
  }
  return (
    <>
      <PathLine path={path} />
      <View className="flex-1">
        <FileText topicId={topicId} path={path} cited={undefined} />
      </View>
      <OrLinesBar>
        <HomeIndicatorRoom />
      </OrLinesBar>
    </>
  );
}
