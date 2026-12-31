import { citedLookChoice, type citedLooks, useChanges, useCitedFile } from "@porcelain/client";
import type { LineRange } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { Choice, type CitedLines, HomeIndicatorRoom, useLanguage } from "../../ui/index.ts";
import { OrLinesBar } from "../comments/chosen-lines.tsx";
import { Loaded } from "../loaded.tsx";
import type { Target } from "../topic/place.ts";
import { PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";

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
        <CitedCode topicId={topicId} lines={{ path, startLine: from, endLine: to ?? from }} />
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

function CitedCode({ topicId, lines }: { topicId: string; lines: LineRange }) {
  const { t } = useLanguage();
  const { path } = lines;
  const changes = useChanges(topicId, "topic");
  const { changed, waiting } = useCitedFile(topicId, path);
  const [look, setLook] = useState<(typeof citedLooks)[number]>("diff");
  const cited: CitedLines = { ...lines, note: "", tone: "ink" };
  return (
    <>
      <PathLine path={path}>
        {changed ? <Choice {...citedLookChoice(t)} value={look} onChange={setLook} /> : null}
      </PathLine>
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
