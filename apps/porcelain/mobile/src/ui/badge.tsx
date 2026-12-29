import { Pressable } from "react-native";
import { Glyph, type GlyphName } from "./glyph.tsx";
import { Spinning } from "./spinning.tsx";
import { Words } from "./words.tsx";

export function Badge({
  glyph,
  label,
  accessibilityLabel = label,
  tone = "quiet",
  selected,
  loading = false,
  onPress,
}: {
  glyph: GlyphName;
  label: string;
  accessibilityLabel?: string;
  tone?: "quiet" | "amber";
  selected?: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, busy: loading }}
      disabled={loading}
      hitSlop={10}
      onPress={onPress}
      className={`min-h-7 flex-row items-center gap-1.5 rounded-lg px-2.5 ${tone === "amber" ? "bg-amber-soft active:bg-amber-mark" : "bg-pick active:bg-edge"}`}
    >
      {loading ? <Spinning /> : <Glyph name={glyph} size={13} tone={tone} />}
      <Words size="tiny" face="strong" tone={tone}>
        {label}
      </Words>
    </Pressable>
  );
}
