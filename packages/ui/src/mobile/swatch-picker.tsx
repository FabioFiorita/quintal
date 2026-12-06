import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./text.tsx";

export function SwatchPicker<Value extends string>({
  label,
  options,
  value,
  optionLabel,
  onChange,
  children,
}: {
  label: string;
  options: readonly Value[];
  value: Value;
  optionLabel: (value: Value) => string;
  onChange: (value: Value) => void;
  children: (value: Value) => ReactNode;
}) {
  return (
    <View className="gap-1.5">
      <Text variant="label">{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        className="flex-row flex-wrap"
      >
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={optionLabel(option)}
              accessibilityState={{ selected }}
              onPress={() => onChange(option)}
              className={`size-12 items-center justify-center rounded-2xl border-2 ${selected ? "border-selected" : "border-transparent active:bg-muted"}`}
            >
              {children(option)}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
