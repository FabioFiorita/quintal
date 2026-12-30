import { type ShownSample, useSampleCard } from "@porcelain/client";
import { folderOf, nameOf, type Sample } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { View } from "react-native";
import { CodePeek, FoldRow, Icon, Row, Rows, StatusText, Text } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";

export function SampleCard({ onOpen, ...shown }: ShownSample) {
  const { open } = shown;
  const counts = useCounts();
  const { others, differ, unfolded, unfold, ...sample } = useSampleCard(shown);
  const { part, path, opening } = sample;
  const words = counts.alike(others.length);
  return (
    <Rows>
      <Row label={`${part}, ${nameOf(path)}`} selected={open === path} onPress={() => onOpen(path)}>
        <View className="flex-1 gap-2.5 py-2">
          <View className="gap-0.5">
            <Text variant="name">{part}</Text>
            <Text variant="quiet">{sample.text}</Text>
          </View>
          {opening ? <CodePeek code={opening} tokens={sample.tokens} /> : null}
          <FileName path={path} />
        </View>
      </Row>
      {others.length > 0 ? (
        <FoldRow label={words} open={unfolded} onPress={() => unfold(!unfolded)}>
          <View className="flex-1">
            <Text variant="quiet">{words}</Text>
            {differ > 0 ? <StatusText tone="amber">{counts.differ(differ)}</StatusText> : null}
          </View>
        </FoldRow>
      ) : null}
      {unfolded
        ? others.map(({ path: other, differs }) => (
            <Row
              key={other}
              label={[other, differs].filter(Boolean).join(", ")}
              selected={open === other}
              onPress={() => onOpen(other)}
            >
              <View className="flex-1 py-2">
                <FileName path={other} />
                {differs ? <StatusText tone="amber">{differs}</StatusText> : null}
              </View>
              <Icon name="next" size={18} tone="quiet" />
            </Row>
          ))
        : null}
    </Rows>
  );
}

export function SampleFlow({
  samples,
  cardOf,
}: {
  samples: readonly Sample[];
  cardOf: (sample: Sample) => ReactNode;
}) {
  return (
    <View>
      {samples.map((sample, index) => (
        <View key={`${sample.part} ${sample.path}`}>
          {index > 0 ? (
            <View aria-hidden className="h-9 items-center">
              <View className="w-px flex-1 bg-input" />
              <View className="-mt-2.5">
                <Icon name="down" size={18} tone="quiet" />
              </View>
            </View>
          ) : null}
          {cardOf(sample)}
        </View>
      ))}
    </View>
  );
}

function FileName({ path }: { path: string }) {
  return (
    <View>
      <Text variant="code" lines={1} cut="middle">
        {nameOf(path)}
      </Text>
      <Text variant="quiet" lines={1} cut="head">
        {folderOf(path)}
      </Text>
    </View>
  );
}
