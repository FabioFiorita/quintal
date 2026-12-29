import { useHeaderOverlap } from "@quintal/ui/mobile";
import { HeaderHeightContext } from "expo-router/react-navigation";
import type { ReactNode } from "react";
import { View } from "react-native";
import { ScopedVariables } from "uniwind";

export function BelowHeader({ children }: { children: ReactNode }) {
  return (
    <ScopedVariables variables={{ "--header-height": useHeaderOverlap() }}>
      <View className="flex-1 pt-[var(--header-height)]">
        <HeaderHeightContext value={0}>{children}</HeaderHeightContext>
      </View>
    </ScopedVariables>
  );
}
