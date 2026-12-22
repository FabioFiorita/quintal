import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

interface Option<Value extends string> {
  value: Value;
  label: string;
  mark?: { label: string; picture: ReactNode };
}

function Chip({
  label,
  mark,
  role,
  selected,
  fill,
  onPress,
}: {
  label: string;
  mark?: Option<string>["mark"];
  role: "radio" | "checkbox";
  selected: boolean;
  fill: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={mark ? `${label}, ${mark.label}` : label}
      accessibilityState={role === "radio" ? { selected } : { checked: selected }}
      onPress={onPress}
      className={`min-h-10 flex-row items-center justify-center gap-2 rounded-4xl border ${fill ? "flex-1 px-1" : "px-4"} ${selected ? "border-primary bg-primary" : "border-border bg-input/30 active:bg-muted"}`}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className={`font-sans text-[15px] font-semibold ${selected ? "text-primary-foreground" : "text-foreground"}`}
      >
        {label}
      </Text>
      {mark?.picture}
    </Pressable>
  );
}

export function Choice<Value extends string>({
  label,
  options,
  value,
  onChange,
  fill = false,
  scroll = false,
}: {
  label: string;
  options: readonly Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  fill?: boolean;
  scroll?: boolean;
}) {
  const group = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className={`flex-row gap-2 ${fill || scroll ? "" : "flex-wrap"}`}
    >
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          mark={option.mark}
          role="radio"
          selected={option.value === value}
          fill={fill}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
  if (!scroll) return group;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="automatic"
      className="-mx-4"
      contentContainerClassName="px-4"
    >
      {group}
    </ScrollView>
  );
}

export function MultiChoice<Value extends string>({
  label,
  options,
  value,
  onChange,
  fill = false,
}: {
  label: string;
  options: readonly Option<Value>[];
  value: readonly Value[];
  onChange: (value: Value[]) => void;
  fill?: boolean;
}) {
  return (
    <View accessibilityLabel={label} className={`flex-row gap-2 ${fill ? "" : "flex-wrap"}`}>
      {options.map((option) => {
        const selected = value.includes(option.value);
        return (
          <Chip
            key={option.value}
            label={option.label}
            role="checkbox"
            selected={selected}
            fill={fill}
            onPress={() =>
              onChange(
                selected
                  ? value.filter((entry) => entry !== option.value)
                  : [...value, option.value],
              )
            }
          />
        );
      })}
    </View>
  );
}
