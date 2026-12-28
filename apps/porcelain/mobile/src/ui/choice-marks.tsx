import { Icon } from "@quintal/ui/mobile";
import { Pressable, View } from "react-native";
import { Words } from "./words.tsx";

export function ChoiceMarks<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="overflow-hidden rounded-2xl border border-border bg-card"
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`min-h-13 flex-row items-center px-3 active:bg-muted ${index > 0 ? "border-t border-border" : ""}`}
          >
            <View className="flex-1">
              <Words face={selected ? "strong" : "plain"}>{option.label}</Words>
            </View>
            {selected ? <Icon name="check" size={20} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
