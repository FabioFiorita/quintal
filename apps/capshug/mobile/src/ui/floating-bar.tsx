import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

const Area = withUniwind(SafeAreaView);

export function FloatingBar({ children }: { children: ReactNode }) {
  return (
    <Area
      edges={["bottom"]}
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 px-4 pb-3"
    >
      <View
        accessibilityLiveRegion="polite"
        className="flex-row items-center gap-3 rounded-2xl border border-border bg-card py-2 pr-2 pl-4"
      >
        {children}
      </View>
    </Area>
  );
}
