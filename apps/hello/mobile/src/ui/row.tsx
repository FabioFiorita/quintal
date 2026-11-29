import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";
import { Surface } from "./surface.tsx";
import { usePalette } from "./palette.ts";

export function Row({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <Surface>
      <Text style={[styles.row, { color: colors.text }]}>{children}</Text>
    </Surface>
  );
}

const styles = StyleSheet.create({
  row: { fontSize: 16, flexShrink: 1 },
});
