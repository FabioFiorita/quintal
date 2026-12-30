import type { ReactNode, Ref } from "react";
import { ScrollView, View, type ScrollViewInstance, type ScrollViewProps } from "react-native";
import { readableWidth } from "./wide-screen.ts";

export function FormScroll({
  ref,
  onScroll,
  children,
}: {
  ref?: Ref<ScrollViewInstance>;
  onScroll?: ScrollViewProps["onScroll"];
  children: ReactNode;
}) {
  return (
    <ScrollView
      ref={ref}
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-5 pb-10"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      scrollToOverflowEnabled
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
    >
      <View className={`${readableWidth} gap-5`}>{children}</View>
    </ScrollView>
  );
}
