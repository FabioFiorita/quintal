import { Text } from "@quintal/ui/mobile";
import { View } from "react-native";

export function OfflineNote({ children }: { children: string }) {
  return (
    <View accessibilityRole="alert" className="rounded-2xl border border-border bg-card px-4 py-3">
      <Text variant="quiet">{children}</Text>
    </View>
  );
}
