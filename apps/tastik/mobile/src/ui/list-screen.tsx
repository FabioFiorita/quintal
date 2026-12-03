import type { ReactElement, ReactNode } from "react";
import { FlatList, KeyboardAvoidingView, View } from "react-native";

export function ListScreen<Entry>({
  entries,
  keyOf,
  render,
  header,
  footer,
  empty,
}: {
  entries: readonly Entry[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, index: number) => ReactElement;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-background">
      <FlatList
        data={entries}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => render(item, index)}
        ListHeaderComponent={header ? <View className="gap-4 pb-3">{header}</View> : undefined}
        ListEmptyComponent={empty ? <View>{empty}</View> : undefined}
        ItemSeparatorComponent={() => <View className="h-2.5" />}
        contentContainerClassName="px-4 pt-3 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        className="flex-1"
      />
      {footer ? (
        <View className="border-t border-border bg-background px-4 pt-3 pb-8">{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
