import { Pressable, View } from "react-native";
import { Glyph, type GlyphName } from "./glyph.tsx";

export function IconPress({
  glyph,
  label,
  quiet = false,
  disabled = false,
  onPress,
}: {
  glyph: GlyphName;
  label: string;
  quiet?: boolean;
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
        <Glyph name={glyph} size={quiet ? 18 : 21} tone={quiet ? "quiet" : "text"} />
      </View>
    </Pressable>
  );
}
