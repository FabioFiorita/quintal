import { Pressable, Text, View } from "react-native";

export function Pill({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress?: () => void;
}) {
  const text = <Text className="font-sans text-[14px] font-semibold text-foreground">{label}</Text>;
  if (!onPress) {
    return (
      <View className="min-h-9 justify-center rounded-4xl border border-border bg-input/30 px-3.5">
        {text}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={6}
      onPress={onPress}
      className="min-h-9 justify-center rounded-4xl border border-border bg-input/30 px-3.5 active:bg-muted"
    >
      {text}
    </Pressable>
  );
}
