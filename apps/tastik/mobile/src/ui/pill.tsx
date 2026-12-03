import { Pressable, Text } from "react-native";

export function Pill({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={6}
      onPress={onPress}
      className="min-h-9 justify-center rounded-full border border-hairline bg-control px-3.5 active:bg-control-pressed"
    >
      <Text className="font-sans text-[14px] font-semibold text-text">{label}</Text>
    </Pressable>
  );
}
