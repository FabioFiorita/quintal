import { Pressable, View } from "react-native";
import { Glyph, type GlyphName } from "./glyph.tsx";

export function IconPress({
  glyph,
  label,
  disabled = false,
  onPress,
}: {
  glyph: GlyphName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      className={disabled ? "opacity-50" : "active:opacity-70"}
    >
      <View className="size-11 items-center justify-center rounded-full">
        <Glyph name={glyph} size={21} tone="text" />
      </View>
    </Pressable>
  );
}
