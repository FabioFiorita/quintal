import {
  type ComparedWay,
  placeIn,
  useComparison,
  usePatternFile,
  useThreadStarter,
} from "@porcelain/client";
import { nameOf, type Pattern, type Reading } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  Bar,
  BelowHeader,
  Button,
  copyToPhone,
  Even,
  Icon,
  Menu,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { FileCode } from "../file-code.tsx";
import { Loaded, NothingHere } from "../loaded.tsx";
import { PathLine } from "../proof/banner.tsx";
import { usePatternHere, usePatternsPlace } from "./place.ts";

interface Shown {
  reading: Reading;
  pattern: Pattern;
  index: number;
}

export function PatternScreen() {
  const { t } = useLanguage();
  const { query, shown } = usePatternHere();
  return (
    <>
      <Stack.Screen options={{ title: shown?.pattern.name ?? "" }} />
      <Loaded query={query}>
        {() =>
          shown ? (
            <BelowHeader>
              <Comparison key={shown.reading.readAt} {...shown} />
            </BelowHeader>
          ) : (
            <NothingHere title={t("failure.notFound")} />
          )
        }
      </Loaded>
    </>
  );
}

export function Comparison({ reading, pattern, index }: Shown) {
  const language = useLanguage();
  const { t } = language;
  const { projectId, way, writeThread } = usePatternsPlace();
  const { data: starter } = useThreadStarter(projectId);
  const [copied, setCopied] = useState("");
  const comparison = useComparison(language, reading, pattern, way);
  const { at, side, beside, sides, title, openFile, threadTo } = comparison;
  const { text } = threadTo("look");
  return (
    <View className="flex-1">
      <View className="border-b border-border px-4 py-3">
        <Text variant="label">{title}</Text>
      </View>
      {sides.map((one) => (
        <Side
          key={one.way}
          reading={reading}
          pattern={pattern}
          shown={one}
          chooses={one === side && pattern.ways.length > 1}
          onFile={(path) => openFile(one.way, path)}
        />
      ))}
      <Bar>
        <Even>
          <Button
            kind="secondary"
            size="compact"
            label={t(copied === text ? "patterns.copied" : "patterns.copy")}
            onPress={() => void copyToPhone(text).then((done) => setCopied(done ? text : ""))}
          />
          {starter ? (
            <Button
              size="compact"
              label={t("patterns.thread.start")}
              onPress={() =>
                writeThread({
                  pattern: index,
                  way: at,
                  path: side.path,
                  besidePath: beside?.path,
                })
              }
            />
          ) : null}
        </Even>
      </Bar>
    </View>
  );
}

function Side({
  reading: { area, readAt },
  pattern,
  shown,
  chooses,
  onFile,
}: {
  reading: Reading;
  pattern: Pattern;
  shown: ComparedWay;
  chooses: boolean;
  onFile: (path: string) => void;
}) {
  const { projectId } = usePatternsPlace();
  const { way, reason, path } = shown;
  return (
    <View className="flex-1 border-b border-border">
      <WayName pattern={pattern} shown={shown} chooses={chooses} />
      {reason ? (
        <View className="border-b border-border px-4 py-2">
          <Text variant="quiet">{reason}</Text>
        </View>
      ) : null}
      <PathLine path={path}>
        <FileChoice shown={shown} onFile={onFile} />
      </PathLine>
      <View className="flex-1">
        <Loaded query={usePatternFile(projectId, area, readAt, path)}>
          {({ content }) => (
            <FileCode key={path} path={path} code={content} cited={placeIn(pattern, way, path)} />
          )}
        </Loaded>
      </View>
    </View>
  );
}

function WayName({
  pattern,
  shown: { way, name, files },
  chooses,
}: {
  pattern: Pattern;
  shown: ComparedWay;
  chooses: boolean;
}) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { openWay } = usePatternsPlace();
  const row = "min-h-11 flex-row items-center gap-3 bg-muted px-4 py-2";
  const words = (
    <>
      <View className="flex-1">
        <Text variant="label" lines={1}>
          {name}
        </Text>
      </View>
      <Text variant="quiet">{format(files.length)}</Text>
    </>
  );
  if (!chooses) return <View className={row}>{words}</View>;
  const label = t("patterns.another", { way: name });
  return (
    <Menu
      fill
      label={label}
      title={pattern.name}
      sections={[
        {
          key: "ways",
          options: pattern.ways.map((one, at) => ({
            label: `${one.name}, ${format(one.files.length)}`,
            selected: at === way,
            onPress: () => openWay(at),
          })),
        },
      ]}
    >
      {(open) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={open}
          className={row}
        >
          {words}
          <Icon name="down" size={18} tone="quiet" />
        </Pressable>
      )}
    </Menu>
  );
}

function FileChoice({
  shown: { name, files, path },
  onFile,
}: {
  shown: ComparedWay;
  onFile: (path: string) => void;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const at = files.findIndex((file) => file.path === path);
  if (files.length === 1 && at === 0) return null;
  const isShared = (file: string) => files.filter((one) => nameOf(one.path) === file).length > 1;
  const label =
    at < 0
      ? counts.files(files.length)
      : t("patterns.file", { number: counts.format(at + 1), total: counts.format(files.length) });
  return (
    <Menu
      label={label}
      title={name}
      sections={[
        {
          key: "files",
          options: files.map((file) => ({
            label: isShared(nameOf(file.path)) ? file.path : nameOf(file.path),
            selected: file.path === path,
            onPress: () => onFile(file.path),
          })),
        },
      ]}
    >
      {(open) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          hitSlop={10}
          onPress={open}
          className="flex-row items-center gap-1"
        >
          <Text variant="quiet">{label}</Text>
          <Icon name="down" size={18} tone="quiet" />
        </Pressable>
      )}
    </Menu>
  );
}
