import { useState } from "react";
import { FlatList, PixelRatio, Pressable, Text } from "react-native";
import { ScopedVariables } from "uniwind";
import { CodeLine, largestScale, longestShown } from "./code-line.tsx";
import { NoteLine, noteLabel } from "../note-row.tsx";
import { firstShown, isWithin, sideOf, type CodeItem, type CodeRange } from "./items.ts";
import { rowsOf } from "./rows.ts";

const lineHeight = 21;
const gapHeight = 36;
const noteHeight = 52;
const letterWidth = 7.5;
const besideText = 64 + 12;
const fewestColumns = 20;
const linesAbove = 4;

export function CodeList({
  label,
  items,
  gapLabel,
  onGap,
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
  chosen?: CodeRange | undefined;
  at?: string | undefined;
  lineHint?: (line: string) => string;
  onLine?: ((side: CodeRange["side"], line: number) => void) | undefined;
  onNote?: (id: string) => void;
}) {
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const scale = Math.min(PixelRatio.getFontScale(), largestScale);
  const line = Math.round(lineHeight * scale);
  const note = Math.round(noteHeight * scale);
  const columns = Math.max(
    fewestColumns,
    Math.floor((screen.width - besideText) / (letterWidth * scale)),
  );
  const drawn = items.map((item) =>
    item.kind === "line"
      ? { item, rows: rowsOf(item.text.slice(0, longestShown), columns) }
      : { item, rows: [] },
  );
  const heights = drawn.map(({ item, rows }) => {
    if (item.kind === "line") return rows.length * line;
    return item.kind === "note" ? note : gapHeight;
  });
  const offsets = placesOf(heights);
  const start = startOf(offsets, firstShown(items, at) - linesAbove, screen.height);
  return (
    <ScopedVariables variables={{ "--line": line, "--note": note }}>
      <FlatList
        key={screen.width === 0 ? "measured" : "shown"}
        accessibilityLabel={label}
        onLayout={({ nativeEvent: { layout } }) =>
          setScreen({ width: Math.floor(layout.width), height: Math.floor(layout.height) })
        }
        className="flex-1 bg-card"
        contentInsetAdjustmentBehavior="automatic"
        data={screen.width === 0 ? [] : drawn}
        extraData={chosen}
        keyExtractor={({ item }) => keyOf(item)}
        initialScrollIndex={start === 0 ? undefined : start}
        initialNumToRender={40}
        windowSize={9}
        getItemLayout={(_data, index) => ({
          index,
          offset: offsets[index] ?? 0,
          length: heights[index] ?? 0,
        })}
        renderItem={({ item: { item, rows } }) => {
          if (item.kind === "line") {
            const { number } = item;
            return (
              <CodeLine
                item={item}
                rows={rows}
                chosen={isWithin(chosen, item)}
                hint={number === null || !onLine ? undefined : lineHint?.(String(number))}
                onPress={onLine && number !== null ? () => onLine(sideOf(item), number) : undefined}
              />
            );
          }
          if (item.kind === "note") {
            const { note } = item;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={noteLabel(note)}
                onPress={() => onNote?.(note.id)}
                className="h-[var(--note)] w-full flex-row items-center gap-3 border-y border-border bg-muted px-4 active:bg-pick"
              >
                <NoteLine {...note} />
              </Pressable>
            );
          }
          return (
            <Gap label={gapLabel(item.to - item.from + 1)} onPress={onGap && (() => onGap(item))} />
          );
        }}
        contentContainerClassName="pb-6"
      />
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

function placesOf(heights: readonly number[]) {
  let next = 0;
  return heights.map((height) => {
    const at = next;
    next += height;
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
      className="h-9 justify-center border-y border-border bg-muted pl-16 active:bg-pick"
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
