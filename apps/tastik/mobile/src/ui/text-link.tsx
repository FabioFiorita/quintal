import { Pressable, Text } from "react-native";

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      className="px-3 py-2"
    >
      <Text className="font-sans text-[15px] text-muted-foreground underline">{label}</Text>
    </Pressable>
  );
}
