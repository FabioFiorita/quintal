import { Pressable, View } from "react-native";
import { Glyph, type GlyphName } from "./glyph.tsx";
import { Spinning } from "./spinning.tsx";

export function IconPress({
  glyph,
  label,
  disabled = false,
  loading = false,
  onPress,
}: {
  glyph: GlyphName;
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      hitSlop={6}
      onPress={onPress}
      className={disabled ? "opacity-50" : "active:opacity-70"}
    >
      <View className="size-11 items-center justify-center rounded-full">
        {loading ? <Spinning /> : <Glyph name={glyph} size={21} tone="text" />}
      </View>
    </Pressable>
  );
}
