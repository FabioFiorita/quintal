import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { BottomRoom, TopRoom } from "./room.tsx";
import { Words } from "./words.tsx";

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
      <View className="h-14 justify-center px-3">
        <Words size="large" face="heading" heading>
          {title}
        </Words>
      </View>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1 bg-background"
        contentContainerClassName="gap-6 px-3 pt-1 pb-6"
      >
        {children}
      </ScrollView>
      <View className="border-t border-border py-1.5 pr-1.5 pl-3">{foot}</View>
      <BottomRoom />
    </>
  );
}
