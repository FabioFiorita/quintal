import { Pressable, StyleSheet, Text } from "react-native";
import { usePalette } from "./palette.ts";

export function Button({
  label,
  busy,
  onPress,
  secondary,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
  secondary?: boolean;
}) {
  const colors = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary
            ? colors.surface
            : pressed
              ? colors["primary-hover"]
              : colors.primary,
          borderColor: secondary ? colors["input-border"] : colors.primary,
        },
      ]}
    >
      <Text style={[styles.label, { color: secondary ? colors.text : colors["on-primary"] }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  label: { fontSize: 15, fontWeight: "700" },
});
