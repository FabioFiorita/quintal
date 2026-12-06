import type { ReactElement, ReactNode } from "react";
import { Pressable, View } from "react-native";
import ReorderableList, { useReorderableDrag } from "react-native-reorderable-list";
import { Icon, KeyboardScreen } from "@quintal/ui/mobile";

export function ReorderableListScreen<Entry>({
  entries,
  keyOf,
  render,
  onReorder,
  header,
  footer,
}: {
  entries: Entry[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, index: number) => ReactElement;
  onReorder: (from: number, to: number) => void;
  header?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <KeyboardScreen>
      <ReorderableList
        data={entries}
        keyExtractor={keyOf}
        onReorder={({ from, to }) => onReorder(from, to)}
        renderItem={({ item, index }) => (
          <View
            className={`border-x border-border bg-card ${index === 0 ? "rounded-tl-2xl rounded-tr-2xl border-t" : ""} ${index === entries.length - 1 ? "rounded-br-2xl rounded-bl-2xl border-b" : ""} overflow-hidden`}
          >
            <View className={index === entries.length - 1 ? "-mb-px" : undefined}>
              {render(item, index)}
            </View>
          </View>
        )}
        ListHeaderComponent={header ? <View className="gap-4 pb-3">{header}</View> : undefined}
        contentContainerClassName="px-4 pt-3 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        className="flex-1"
      />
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
      delayLongPress={150}
      className="size-11 items-center justify-center"
    >
      <Icon name="grip" size={20} tone="quiet" />
    </Pressable>
  );
}
