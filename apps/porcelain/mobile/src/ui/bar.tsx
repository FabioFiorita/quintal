import type { ReactNode } from "react";
import { View } from "react-native";
import { BottomRoom } from "./room.tsx";

export function Bar({ last = true, children }: { last?: boolean; children: ReactNode }) {
  return (
    <View className="border-t border-border bg-sunk">
      <View className="gap-2.5 px-4 py-2.5">{children}</View>
      {last ? <BottomRoom /> : null}
    </View>
  );
}
