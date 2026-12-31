import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@quintal/ui/mobile";

export function Side({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SafeAreaView edges={["top"]} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1"
        contentContainerClassName="gap-3 p-2 pb-6"
      >
        <View className="px-2">
          <Text variant="title">{title}</Text>
        </View>
        {children}
      </ScrollView>
    </>
  );
}
