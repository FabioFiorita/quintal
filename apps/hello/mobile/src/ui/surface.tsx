import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { usePalette } from "./palette.ts";

export function Surface({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 15, borderRadius: 16, borderWidth: 1, gap: 12 },
});
