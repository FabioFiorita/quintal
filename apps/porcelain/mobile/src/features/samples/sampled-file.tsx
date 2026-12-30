import { useSampledFile, useSamples, useTokens } from "@porcelain/client";
import type { ProjectSamples, Sample } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import {
  BelowHeader,
  type ChosenLines,
  CodeList,
  fileItems,
  HomeIndicatorRoom,
  StatusText,
  Strip,
  Text,
  useAskFirst,
  withLine,
} from "../../ui/index.ts";
import { LinesBar } from "../comments/lines-bar.tsx";
import { useCounts } from "../counts.ts";
import { Loaded, NothingHere } from "../loaded.tsx";
import { PathLine } from "../proof/banner.tsx";
import { useSampleComments } from "./kept-comments.ts";
import { useSamplesPlace } from "./place.ts";
import { useSampleNote } from "./your-comments.tsx";

interface Shown {
  look: ProjectSamples;
  sample: Sample;
  path: string;
}

export function useSampleHere() {
  const { projectId, area, part, path } = useSamplesPlace();
  const query = useSamples(projectId);
  const look = query.data?.looks.find((one) => one.area === area);
  const sample = look?.samples.find((one) => one.part === part);
  return { query, shown: look && sample && path ? { look, sample, path } : undefined };
}

export function SampledFileScreen() {
  const { t } = useLanguage();
  const { part } = useSamplesPlace();
  const { query, shown } = useSampleHere();
  return (
    <>
      <Stack.Screen options={{ title: part ?? "" }} />
      <Loaded query={query}>
        {() =>
          shown ? (
            <BelowHeader>
              <SampledFile {...shown} />
            </BelowHeader>
          ) : (
            <NothingHere title={t("failure.notFound")} />
          )
        }
      </Loaded>
    </>
  );
}

export function SampledFile({ look, sample, path }: Shown) {
  const { projectId, write } = useSamplesPlace();
  const [chosen, choose] = useState<ChosenLines>();
  const { area } = look;
  const { part, text } = sample;
  const differs = sample.alike.find((other) => other.path === path)?.differs;
  return (
    <View className="flex-1">
      <Strip tone={differs ? "amber" : "ink"}>
        <View className="flex-1">
          {differs ? <StatusText tone="amber">{differs}</StatusText> : <Text>{text}</Text>}
        </View>
      </Strip>
      <PathLine path={path} />
      <View className="flex-1">
        <Loaded query={useSampledFile(projectId, area, path)}>
          {({ content }) => (
            <Code
              look={look}
              sample={sample}
              path={path}
              code={content}
              chosen={chosen}
              onLine={(line) => choose(withLine(chosen, "after", line))}
            />
          )}
        </Loaded>
      </View>
      {chosen ? (
        <LinesBar
          range={chosen.range}
          onCancel={() => choose(undefined)}
          onComment={() => {
            const { startLine, endLine } = chosen.range;
            choose(undefined);
            write({ area, part, path, from: String(startLine), to: String(endLine) });
          }}
        />
      ) : (
        <HomeIndicatorRoom />
      )}
    </View>
  );
}

function Code({
  look,
  sample,
  path,
  code,
  chosen,
  onLine,
}: Shown & {
  code: string;
  chosen: ChosenLines | undefined;
  onLine: (line: number) => void;
}) {
  const { t } = useLanguage();
  const { unmodified } = useCounts();
  const ask = useAskFirst();
  const noteOf = useSampleNote();
  const { projectId, comment: opened } = useSamplesPlace();
  const { comments, remove } = useSampleComments(projectId);
  const here = comments.filter((one) => one.path === path && one.headSha === look.headSha);
  const { startLine, endLine } = sample;
  const cited =
    sample.path === path ? { startLine, endLine, note: "", tone: "ink" as const } : undefined;
  const notes = here.map((comment) => ({
    id: comment.id,
    side: "after" as const,
    startLine: comment.startLine,
    endLine: comment.endLine,
    words: comment.body,
    state: noteOf(comment),
    icon: "comment" as const,
  }));
  const read = (id: string) => {
    const note = notes.find((one) => one.id === id);
    if (!note) return;
    ask(note.state, note.words, {
      label: t("samples.comments.remove"),
      danger: true,
      onPress: () => remove(id),
    });
  };
  return (
    <CodeList
      label={path}
      items={fileItems(code, useTokens(path, code), cited, notes)}
      gapLabel={unmodified}
      chosen={chosen?.range}
      at={opened}
      lineHint={(line) => t("comment.line", { line })}
      onLine={(_side, line) => onLine(line)}
      onNote={read}
    />
  );
}
