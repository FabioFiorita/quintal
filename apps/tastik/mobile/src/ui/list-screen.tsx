import type { ReactElement, ReactNode } from "react";
import { Icon, KeyboardScreen, readableWidth, usePullToRefresh } from "@quintal/ui/mobile";
import { FlatList, Pressable, View } from "react-native";
import ReorderableList, { useReorderableDrag } from "react-native-reorderable-list";

const dragDelay = 150;

export function ListScreen<Entry>({
  entries,
  keyOf,
  render,
  onReorder,
  onRefresh,
  header,
  footer,
  empty,
}: {
  entries: readonly Entry[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, index: number) => ReactElement;
  onReorder?: (from: number, to: number) => void;
  onRefresh?: () => Promise<unknown>;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  const listHeader = header ? <View className="gap-4 pb-3">{header}</View> : undefined;
  const listEmpty = empty ? <View>{empty}</View> : undefined;
  const refreshControl = usePullToRefresh(onRefresh);
  return (
    <KeyboardScreen>
      {onReorder ? (
        <ReorderableList
          data={[...entries]}
          keyExtractor={keyOf}
          onReorder={({ from, to }) => onReorder(from, to)}
          panActivateAfterLongPress={dragDelay + 20}
          renderItem={({ item, index }) => (
            <View
              className={`border-x border-border bg-card ${index === 0 ? "rounded-tl-2xl rounded-tr-2xl border-t" : ""} ${index === entries.length - 1 ? "rounded-br-2xl rounded-bl-2xl border-b" : ""} overflow-hidden`}
            >
              <View className={index === entries.length - 1 ? "-mb-px" : undefined}>
                {render(item, index)}
              </View>
            </View>
          )}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          contentContainerClassName={`${readableWidth} px-4 pt-3 pb-6`}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={refreshControl}
          className="flex-1"
        />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={keyOf}
          renderItem={({ item, index }) => render(item, index)}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          contentContainerClassName={`${readableWidth} px-4 pt-3 pb-6`}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={refreshControl}
          className="flex-1"
        />
      )}
      {footer ? (
        <View className="border-t border-border bg-background px-4 pt-3 pb-8">{footer}</View>
      ) : null}
    </KeyboardScreen>
  );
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
