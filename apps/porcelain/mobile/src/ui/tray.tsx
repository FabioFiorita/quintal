import type { ReactNode } from "react";
import { View } from "react-native";

export function Tray({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <View
      className={`rounded-2xl border pt-2 pb-1 ${done ? "border-transparent bg-sunk" : "border-border bg-raised"}`}
    >
      {children}
    </View>
  );
}
