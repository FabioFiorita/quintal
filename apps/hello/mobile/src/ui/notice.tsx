import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { usePalette } from "./palette.ts";

export function Notice({
  children,
  kind,
  action,
}: {
  children: ReactNode;
  kind: "loading" | "error" | "empty";
  action?: ReactNode;
}) {
  const colors = usePalette();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: kind === "error" ? colors["danger-surface"] : colors["surface-muted"],
          borderColor: colors.border,
        },
      ]}
    >
      {kind === "loading" && <ActivityIndicator color={colors.primary} />}
      <Text
        accessibilityRole={kind === "error" ? "alert" : "text"}
        accessibilityLiveRegion="polite"
        style={{ color: kind === "error" ? colors.danger : colors["text-muted"] }}
      >
        {children}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 15, borderRadius: 16, borderWidth: 1, gap: 12 },
});
