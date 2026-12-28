import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

export function Capped({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="max-h-60 grow-0 border-b border-border bg-raised"
    >
      <View className="gap-2.5 px-4 py-3">{children}</View>
    </ScrollView>
  );
}
