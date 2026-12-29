import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@quintal/ui/mobile";
import { BottomRoom, TopRoom } from "./room.tsx";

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
      <TopRoom />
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
      <BottomRoom />
    </>
  );
}
