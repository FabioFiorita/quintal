import { useIsOffline } from "@quintal/api/client";
import { View } from "react-native";
import { Text } from "./text.tsx";

export function OfflineNote({ children }: { children: string }) {
  if (!useIsOffline()) return null;
  return (
    <View accessibilityRole="alert" className="rounded-2xl border border-border bg-card px-4 py-3">
      <Text variant="quiet">{children}</Text>
    </View>
  );
}
