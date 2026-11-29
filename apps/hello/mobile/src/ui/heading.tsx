import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";
import { usePalette } from "./palette.ts";

export function Heading({ children, primary }: { children: ReactNode; primary?: boolean }) {
  const colors = usePalette();
  return (
    <Text
      accessibilityRole="header"
      style={[primary ? styles.title : styles.heading, { color: colors.text }]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 37, letterSpacing: -1.2, fontWeight: "800" },
  heading: { fontSize: 19, fontWeight: "700", marginTop: 8 },
});
