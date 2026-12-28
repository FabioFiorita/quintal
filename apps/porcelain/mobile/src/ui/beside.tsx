import type { ReactNode } from "react";
import { View } from "react-native";

export function Beside({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <View className="flex-1 flex-row">
      {side ? <View className="w-72 border-r border-border bg-background">{side}</View> : null}
      <View className="flex-1">{children}</View>
    </View>
  );
}

export function BesideProof({ proof, children }: { proof: ReactNode; children: ReactNode }) {
  return (
    <View className="flex-1 flex-row gap-2 pr-2">
      <View className="flex-[5]">{children}</View>
      <View className="flex-[6]">{proof}</View>
    </View>
  );
}
