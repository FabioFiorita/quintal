import { useState } from "react";
import { FlatList, PixelRatio, Pressable, ScrollView, Text } from "react-native";
import { ScopedVariables } from "uniwind";
import { BottomRoom } from "../room.tsx";
import { CodeLine, largestScale, longestShown } from "./code-line.tsx";
import { NoteRow } from "../note-row.tsx";
import { firstShown, isWithin, sideOf, type CodeItem, type CodeRange } from "./items.ts";

const lineHeight = 21;
const gapHeight = 36;
const noteHeight = 52;
const letterWidth = 7.5;
const besideText = 64 + 24;
const linesAbove = 4;

export function CodeList({
  label,
  items,
  gapLabel,
  onGap,
  room = false,
  chosen,
  at,
  lineHint,
  onLine,
  onNote,
}: {
  label: string;
  items: readonly CodeItem[];
  gapLabel: (lines: number) => string;
  onGap?: ((gap: { from: number; to: number }) => void) | undefined;
  room?: boolean;
  chosen?: CodeRange | undefined;
  at?: string | undefined;
  lineHint?: (line: string) => string;
  onLine?: ((side: CodeRange["side"], line: number) => void) | undefined;
  onNote?: (id: string) => void;
}) {
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const scale = Math.min(PixelRatio.getFontScale(), largestScale);
  const heights = {
    line: Math.round(lineHeight * scale),
    gap: gapHeight,
    note: Math.round(noteHeight * scale),
  };
  const longest = Math.min(
    longestShown,
    items.reduce(
      (most, item) =>
        item.kind === "line"
          ? Math.max(most, item.text.length + (item.text.split("\t").length - 1) * 3)
          : most,
      0,
    ),
  );
  const width = Math.max(screen.width, Math.ceil(longest * letterWidth * scale) + besideText);
  const offsets = placesOf(items, heights);
  const start = startOf(offsets, firstShown(items, at) - linesAbove, screen.height);
  return (
    <ScopedVariables
      variables={{
        "--code": width,
        "--line": heights.line,
        "--note": heights.note,
        "--screen": screen.width,
      }}
    >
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
            extraData={chosen}
            keyExtractor={keyOf}
            initialScrollIndex={start === 0 ? undefined : start}
            initialNumToRender={40}
            windowSize={9}
            getItemLayout={(_data, index) => ({
              index,
              offset: offsets[index] ?? 0,
              length: heights[items[index]?.kind ?? "line"],
            })}
            renderItem={({ item }) => {
              if (item.kind === "line") {
                const { number } = item;
                return (
                  <CodeLine
                    item={item}
                    chosen={isWithin(chosen, item)}
                    hint={number === null || !onLine ? undefined : lineHint?.(String(number))}
                    onPress={
                      onLine && number !== null ? () => onLine(sideOf(item), number) : undefined
                    }
                  />
                );
              }
              if (item.kind === "note") {
                const { note } = item;
                return <NoteRow look="code" {...note} onPress={() => onNote?.(note.id)} />;
              }
              return (
                <Gap
                  label={gapLabel(item.to - item.from + 1)}
                  onPress={onGap && (() => onGap(item))}
                />
              );
            }}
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

function keyOf(item: CodeItem) {
  if (item.kind === "gap") return `gap ${item.from}`;
  return item.kind === "note" ? `note ${item.note.id}` : `${item.change} ${item.number}`;
}

function placesOf(items: readonly CodeItem[], heights: Record<CodeItem["kind"], number>) {
  let next = 0;
  return items.map((item) => {
    const at = next;
    next += heights[item.kind];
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
