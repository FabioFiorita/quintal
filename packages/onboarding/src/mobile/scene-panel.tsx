import type { ReactNode } from "react";
import { View } from "react-native";

export function ScenePanel({ children }: { children: ReactNode }) {
  return <View className="gap-4 rounded-3xl bg-selected/10 px-4 py-5">{children}</View>;
}
