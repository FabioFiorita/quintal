import { Pressable } from "react-native";
import { Glyph, type GlyphName } from "./glyph.tsx";
import { Words } from "./words.tsx";

export function Badge({
  glyph,
  label,
  accessibilityLabel,
  onPress,
}: {
  glyph: GlyphName;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={10}
      onPress={onPress}
      className="min-h-7 flex-row items-center gap-1.5 rounded-lg bg-pick px-2.5 active:bg-edge"
    >
      <Glyph name={glyph} size={13} tone="quiet" />
      <Words size="tiny" face="strong" tone="quiet">
        {label}
      </Words>
    </Pressable>
  );
}
