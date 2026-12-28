import type { ReactNode } from "react";
import { View } from "react-native";
import { Glyph } from "./glyph.tsx";

export function Note({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      className="gap-3 rounded-xl border border-amber/40 bg-amber-soft px-3.5 py-3"
    >
      <View className="flex-row gap-2.5">
        <View className="pt-0.5">
          <Glyph name="alert" size={17} tone="amber" />
        </View>
        <View className="flex-1">{children}</View>
      </View>
      {action}
    </View>
  );
}
