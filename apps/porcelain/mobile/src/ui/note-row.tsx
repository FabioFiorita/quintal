import { Pressable, View } from "react-native";
import { Glyph, type GlyphName } from "./glyph.tsx";
import { Words } from "./words.tsx";

export interface NoteWords {
  readonly words: string;
  readonly state: string;
  readonly glyph: GlyphName;
  readonly tone: "quiet" | "amber" | "celadon";
}

const looks = {
  code: "h-[var(--note)] w-[var(--screen)] border-y border-border bg-sunk pr-3 pl-4",
  card: "min-h-14 rounded-xl border border-border bg-raised py-2 pr-3 pl-3",
} as const;

export function NoteRow({
  look,
  words,
  state,
  glyph,
  tone,
  onPress,
}: NoteWords & { look: keyof typeof looks; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[words, state].filter(Boolean).join(", ")}
      onPress={onPress}
      className={`flex-row items-center gap-3 active:bg-pick ${looks[look]}`}
    >
      <Glyph name={glyph} size={17} tone={tone} />
      <View className="flex-1">
        <Words size="small" lines={1}>
          {words}
        </Words>
        {state ? (
          <Words size="tiny" tone={tone} lines={1}>
            {state}
          </Words>
        ) : null}
      </View>
      <Glyph name="next" size={16} tone="quiet" />
    </Pressable>
  );
}
