import { Pressable, Text } from "react-native";

export function TextLink({
  label,
  accessibilityLabel,
  inline = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  inline?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={inline ? 8 : undefined}
      onPress={onPress}
      className={inline ? "self-start" : "px-3 py-2"}
    >
      <Text numberOfLines={1} className="font-sans text-[15px] text-muted-foreground underline">
        {label}
      </Text>
    </Pressable>
  );
}
