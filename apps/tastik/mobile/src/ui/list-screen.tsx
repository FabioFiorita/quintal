import { useState, type ReactElement, type ReactNode } from "react";
import { Icon, KeyboardScreen, Text, usePullToRefresh } from "@quintal/ui/mobile";
import { FlatList, Pressable, View } from "react-native";
import {
  NestedReorderableList,
  ScrollViewContainer,
  useReorderableDrag,
} from "react-native-reorderable-list";
import { scheduleOnRN } from "react-native-worklets";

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
        contentContainerClassName="px-4 pt-3 pb-6"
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
  const [dragging, setDragging] = useState<string>();
  const refreshControl = usePullToRefresh(onRefresh);
  return (
    <KeyboardScreen>
      <ScrollViewContainer
        contentContainerClassName="px-4 pt-3 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={refreshControl}
        className="flex-1"
      >
        {listHeader(header)}
        {groups.length === 0 ? empty : null}
        <View className="gap-4">
          {groups.map((group) => (
            <View key={group.key} className={dragging === group.key ? "z-10 gap-2" : "gap-2"}>
              {group.title ? <Text variant="label">{group.title}</Text> : null}
              <NestedReorderableList
                data={[...group.entries]}
                keyExtractor={keyOf}
                onReorder={({ from, to }) => onReorder(group, from, to)}
                onDragStart={() => {
                  "worklet";
                  scheduleOnRN(setDragging, group.key);
                }}
                onDragEnd={() => {
                  "worklet";
                  scheduleOnRN(setDragging, undefined);
                }}
                className="overflow-visible"
                renderItem={({ item, index }) => (
                  <ReorderCell first={index === 0} last={index === group.entries.length - 1}>
                    {render(item, group)}
                  </ReorderCell>
                )}
                scrollable={false}
                scrollEnabled={false}
              />
            </View>
          ))}
        </View>
      </ScrollViewContainer>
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
      className={`border-x border-border bg-card ${first ? "rounded-tl-2xl rounded-tr-2xl border-t" : ""} ${last ? "rounded-br-2xl rounded-bl-2xl border-b" : ""} overflow-hidden`}
    >
      <View className={last ? "-mb-px" : undefined}>{children}</View>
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
