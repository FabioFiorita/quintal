import type { ReactElement, ReactNode } from "react";
import {
  Icon,
  KeyboardScreen,
  readableWidth,
  Text,
  useHeaderOverlap,
  usePullToRefresh,
} from "@quintal/ui/mobile";
import { FlatList, Pressable, View } from "react-native";
import ReorderableList, { useReorderableDrag } from "react-native-reorderable-list";

const dragDelay = 150;

export function ListScreen<Entry>({
  entries,
  keyOf,
  render,
  onRefresh,
  header,
  footer,
  empty,
}: {
  entries: readonly Entry[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, index: number) => ReactElement;
  onRefresh?: () => Promise<unknown>;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  const refreshControl = usePullToRefresh(onRefresh);
  return (
    <KeyboardScreen>
      <FlatList
        data={entries}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => render(item, index)}
        ListHeaderComponent={listHeader(header)}
        ListEmptyComponent={empty ? <View>{empty}</View> : undefined}
        ItemSeparatorComponent={() => <View className="h-2.5" />}
        contentContainerClassName={`${readableWidth} px-4 pt-3 pb-6`}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={refreshControl}
        className="flex-1"
      />
      <ListFooter footer={footer} />
    </KeyboardScreen>
  );
}

export interface ReorderGroup<Entry> {
  key: string;
  title?: string;
  entries: readonly Entry[];
}

type ReorderRow<Entry> =
  | { kind: "heading"; key: string; title: string; first: boolean }
  | { kind: "entry"; entry: Entry; group: ReorderGroup<Entry>; start: number; index: number };

function reorderRows<Entry>(groups: readonly ReorderGroup<Entry>[]) {
  const rows: ReorderRow<Entry>[] = [];
  const bounds: (readonly [number, number])[] = [];
  for (const group of groups) {
    if (group.title !== undefined) {
      bounds.push([rows.length, rows.length]);
      rows.push({
        kind: "heading",
        key: `heading:${group.key}`,
        title: group.title,
        first: rows.length === 0,
      });
    }
    const start = rows.length;
    const last = start + group.entries.length - 1;
    group.entries.forEach((entry, index) => {
      bounds.push([start, last]);
      rows.push({ kind: "entry", entry, group, start, index });
    });
  }
  return { rows, bounds };
}

export function ReorderScreen<Entry>({
  groups,
  keyOf,
  render,
  onReorder,
  onRefresh,
  header,
  footer,
  empty,
}: {
  groups: readonly ReorderGroup<Entry>[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, group: ReorderGroup<Entry>) => ReactElement;
  onReorder: (group: ReorderGroup<Entry>, from: number, to: number) => void;
  onRefresh?: () => Promise<unknown>;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  const { rows, bounds } = reorderRows(groups);
  const refreshControl = usePullToRefresh(onRefresh);
  const hiddenTop = useHeaderOverlap();
  return (
    <KeyboardScreen>
      <ReorderableList
        data={rows}
        dragBounds={bounds}
        autoscrollThresholdOffset={{ top: hiddenTop }}
        scrollToOverflowEnabled
        keyExtractor={(row) => (row.kind === "heading" ? row.key : keyOf(row.entry))}
        onReorder={({ from, to }) => {
          const row = rows[from];
          if (row?.kind === "entry") onReorder(row.group, from - row.start, to - row.start);
        }}
        panActivateAfterLongPress={dragDelay + 20}
        renderItem={({ item: row }) =>
          row.kind === "heading" ? (
            <View className={row.first ? "pb-2" : "pt-4 pb-2"}>
              <Text variant="label">{row.title}</Text>
            </View>
          ) : (
            <ReorderCell first={row.index === 0} last={row.index === row.group.entries.length - 1}>
              {render(row.entry, row.group)}
            </ReorderCell>
          )
        }
        ListHeaderComponent={listHeader(header)}
        ListEmptyComponent={empty ? <View>{empty}</View> : undefined}
        contentContainerClassName={`${readableWidth} px-4 pt-3 pb-6`}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={refreshControl}
        className="flex-1"
      />
      <ListFooter footer={footer} />
    </KeyboardScreen>
  );
}

function ReorderCell({
  first,
  last,
  children,
}: {
  first: boolean;
  last: boolean;
  children: ReactNode;
}) {
  return (
    <View
      className={`overflow-hidden bg-card ${first ? "rounded-t-2xl" : ""} ${last ? "rounded-b-2xl" : ""}`}
    >
      <View className={last ? "-mb-px" : undefined}>{children}</View>
      <View
        pointerEvents="none"
        className={`absolute inset-x-0 border border-border ${first ? "top-0 rounded-t-2xl" : "-top-4"} ${last ? "bottom-0 rounded-b-2xl" : "-bottom-4"}`}
      />
    </View>
  );
}

function listHeader(header: ReactNode) {
  return header ? <View className="gap-4 pb-3">{header}</View> : undefined;
}

function ListFooter({ footer }: { footer: ReactNode }) {
  return footer ? (
    <View className="border-t border-border bg-background px-4 pt-3 pb-8">{footer}</View>
  ) : null;
}

export function DragHandle({ label }: { label: string }) {
  const drag = useReorderableDrag();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onLongPress={drag}
      delayLongPress={dragDelay}
      className="size-11 items-center justify-center"
    >
      <Icon name="grip" size={20} tone="quiet" />
    </Pressable>
  );
}
