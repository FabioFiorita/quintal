import { Pressable, View } from "react-native";
import { Glyph } from "./glyph.tsx";

export function ReviewCircle({
  checked,
  label,
  onPress,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      className="size-11 items-center justify-center active:opacity-60"
    >
      <View
        className={`size-6 items-center justify-center rounded-full border-2 ${checked ? "border-celadon bg-celadon" : "border-edge"}`}
      >
        {checked ? <Glyph name="check" size={14} tone="paper" /> : null}
      </View>
    </Pressable>
  );
}
