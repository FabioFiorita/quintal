import { useState } from "react";
import { FlatList, PixelRatio, Pressable, ScrollView, Text } from "react-native";
import { ScopedVariables } from "uniwind";
import { BottomRoom } from "../room.tsx";
import { CodeLine, largestScale, longestShown } from "./code-line.tsx";
import { firstCited, type CodeItem } from "./items.ts";

const lineHeight = 21;
const gapHeight = 36;
const letterWidth = 7.5;
const besideText = 64 + 24;
const linesAbove = 4;

export function CodeList({
  label,
  items,
  gapLabel,
  onGap,
  room = false,
}: {
  label: string;
  items: readonly CodeItem[];
  gapLabel: (lines: number) => string;
  onGap?: ((gap: { from: number; to: number }) => void) | undefined;
  room?: boolean;
}) {
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const scale = Math.min(PixelRatio.getFontScale(), largestScale);
  const line = Math.round(lineHeight * scale);
  const longest = Math.min(
    longestShown,
    items.reduce(
      (most, item) =>
        item.kind === "gap"
          ? most
          : Math.max(most, item.text.length + (item.text.split("\t").length - 1) * 3),
      0,
    ),
  );
  const width = Math.max(screen.width, Math.ceil(longest * letterWidth * scale) + besideText);
  const offsets = placesOf(items, line);
  const start = startOf(offsets, firstCited(items) - linesAbove, screen.height);
  return (
    <ScopedVariables variables={{ "--code": width, "--line": line, "--screen": screen.width }}>
      <ScrollView
        horizontal
        accessibilityLabel={label}
        contentInsetAdjustmentBehavior="automatic"
        onLayout={({ nativeEvent: { layout } }) =>
          setScreen({ width: Math.floor(layout.width), height: Math.floor(layout.height) })
        }
        className="flex-1 bg-paper"
      >
        {screen.width === 0 ? null : (
          <FlatList
            contentInsetAdjustmentBehavior="automatic"
            data={items}
            keyExtractor={(item) =>
              item.kind === "gap" ? `gap ${item.from}` : `${item.change} ${item.number}`
            }
            initialScrollIndex={start === 0 ? undefined : start}
            initialNumToRender={40}
            windowSize={9}
            getItemLayout={(_data, index) => ({
              index,
              offset: offsets[index] ?? 0,
              length: items[index]?.kind === "gap" ? gapHeight : line,
            })}
            renderItem={({ item }) =>
              item.kind === "line" ? (
                <CodeLine item={item} />
              ) : (
                <Gap
                  label={gapLabel(item.to - item.from + 1)}
                  onPress={onGap && (() => onGap(item))}
                />
              )
            }
            ListFooterComponent={room ? <BottomRoom /> : undefined}
            contentContainerClassName="pb-6"
            className="w-[var(--code)]"
          />
        )}
      </ScrollView>
    </ScopedVariables>
  );
}

function startOf(offsets: readonly number[], wanted: number, height: number) {
  const lowest = (offsets.at(-1) ?? 0) - height;
  const latest = offsets.findLastIndex((offset) => offset <= lowest);
  return Math.max(0, Math.min(wanted, latest));
}

function placesOf(items: readonly CodeItem[], line: number) {
  let next = 0;
  return items.map((item) => {
    const at = next;
    next += item.kind === "gap" ? gapHeight : line;
    return at;
  });
}

function Gap({ label, onPress }: { label: string; onPress: (() => void) | undefined }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      className="h-9 justify-center border-y border-border bg-sunk pl-16 active:bg-pick"
    >
      <Text
        maxFontSizeMultiplier={largestScale}
        className="font-sans text-[13px] text-muted-foreground"
      >
        {label}
      </Text>
    </Pressable>
  );
}
