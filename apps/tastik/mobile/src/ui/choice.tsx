import { Pressable, ScrollView, Text, View } from "react-native";

export function Choice<Value extends string>({
  label,
  options,
  value,
  onChange,
  fill = false,
  scroll = false,
}: {
  label: string;
  options: readonly { value: Value; label: string }[];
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
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`min-h-10 items-center justify-center rounded-full border ${fill ? "flex-1 px-1" : "px-4"} ${selected ? "border-primary bg-primary" : "border-border bg-input/30 active:bg-muted"}`}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className={`font-sans text-[15px] font-semibold ${selected ? "text-primary-foreground" : "text-foreground"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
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
