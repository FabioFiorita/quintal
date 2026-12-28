import { Pressable, Text, View } from "react-native";

export function Segments<Value extends string>({
  label,
  value,
  options,
  onChange,
  tall = false,
}: {
  label: string;
  value: Value;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
  tall?: boolean;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row gap-0.5 rounded-xl border border-border bg-sunk p-0.5"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(option.value)}
            className={`${tall ? "min-h-10 flex-1" : "min-h-8"} items-center justify-center rounded-[10px] px-3 ${selected ? "bg-raised shadow-sm" : "active:bg-pick"}`}
          >
            <Text
              numberOfLines={1}
              className={`font-sans font-semibold ${tall ? "text-[15px]" : "text-[13px]"} ${selected ? "text-foreground" : "text-muted-foreground"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
