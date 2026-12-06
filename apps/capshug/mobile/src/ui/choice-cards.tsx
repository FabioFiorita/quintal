import { Camera, Check, MessageSquareText, PenLine } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { withUniwind } from "uniwind";

const glyphs = {
  camera: withUniwind(Camera),
  describe: withUniwind(MessageSquareText),
  byHand: withUniwind(PenLine),
} as const;

const Tick = withUniwind(Check);

export type ChoiceCardIcon = keyof typeof glyphs;

export interface ChoiceCard<Value extends string> {
  value: Value;
  title: string;
  detail: string;
  icon: ChoiceCardIcon;
}

export function ChoiceCards<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly ChoiceCard<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className="gap-3">
      {options.map((option) => {
        const selected = option.value === value;
        const Glyph = glyphs[option.icon];
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.title}
            accessibilityHint={option.detail}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`flex-row items-center gap-4 rounded-2xl border-2 px-4 py-4 ${selected ? "border-selected bg-selected/10" : "border-border bg-card active:bg-muted"}`}
          >
            <View
              className={`size-11 items-center justify-center rounded-full ${selected ? "bg-selected/15" : "bg-muted"}`}
            >
              <Glyph
                size={22}
                strokeWidth={2}
                colorClassName={selected ? "accent-selected" : "accent-muted-foreground"}
              />
            </View>
            <View className="min-w-0 flex-1 gap-0.5">
              <Text className="font-sans text-[17px] leading-[22px] font-semibold text-foreground">
                {option.title}
              </Text>
              <Text className="font-sans text-[15px] leading-[20px] text-muted-foreground">
                {option.detail}
              </Text>
            </View>
            <View
              className={`size-6 items-center justify-center rounded-full border-2 ${selected ? "border-selected bg-selected" : "border-input"}`}
            >
              {selected ? (
                <Tick size={14} strokeWidth={3} colorClassName="accent-background" />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
