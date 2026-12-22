import { readableWidth, useWideScreen } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { View } from "react-native";

export function usePageWidth() {
  return useWideScreen() ? "w-full max-w-6xl self-center px-5" : `${readableWidth} px-4`;
}

export function TwoColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <View className="flex-row items-start gap-4">
      <View className="min-w-0 grow-[4] basis-0 gap-3">{left}</View>
      <View className="min-w-0 grow-[3] basis-0 gap-3">{right}</View>
    </View>
  );
}
