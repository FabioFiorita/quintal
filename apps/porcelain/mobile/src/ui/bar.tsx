import { BottomBar, HomeIndicatorRoom } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { View } from "react-native";

export function Bar({ last = true, children }: { last?: boolean; children: ReactNode }) {
  return (
    <>
      <BottomBar edge className="px-4">
        <View className="gap-3">{children}</View>
      </BottomBar>
      {last ? <HomeIndicatorRoom /> : null}
    </>
  );
}
