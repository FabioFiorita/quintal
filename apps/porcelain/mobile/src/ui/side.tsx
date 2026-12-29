import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomeIndicatorRoom, Text } from "@quintal/ui/mobile";

export function Side({
  title,
  foot,
  children,
}: {
  title: string;
  foot: ReactNode;
  children: ReactNode;
}) {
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
      <View className="border-t border-border py-1.5 pr-1.5 pl-3">{foot}</View>
      <HomeIndicatorRoom />
    </>
  );
}
