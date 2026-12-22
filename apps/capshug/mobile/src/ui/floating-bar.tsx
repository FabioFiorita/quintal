import type { ReactNode } from "react";
import { readableWidth } from "@quintal/ui/mobile";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

const Area = withUniwind(SafeAreaView);

export function FloatingBar({ children }: { children: ReactNode }) {
  return (
    <Area
      edges={["bottom", "left", "right"]}
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 pb-3"
    >
      <View pointerEvents="box-none" className={`${readableWidth} px-4`}>
        <View
          accessibilityLiveRegion="polite"
          className="flex-row items-center gap-3 rounded-2xl border border-border bg-card py-2 pr-2 pl-4"
        >
          {children}
        </View>
      </View>
    </Area>
  );
}
