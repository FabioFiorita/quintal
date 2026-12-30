import { Pressable, Text as NativeText, View } from "react-native";
import { Icon } from "./icon.tsx";
import { Text } from "./text.tsx";

export function SheetHeading({ children }: { children: string }) {
  return (
    <View className="px-2 pt-3 pb-1">
      <Text variant="quiet">{children}</Text>
    </View>
  );
}

export function SheetOption({
  label,
  selected,
  danger = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-12 flex-row items-center justify-between gap-3 rounded-2xl px-3 active:bg-muted"
    >
      <NativeText
        className={`font-sans text-[17px] ${danger ? "text-destructive" : "text-foreground"} ${selected ? "font-semibold" : ""}`}
      >
        {label}
      </NativeText>
      {selected ? <Icon name="check" size={20} /> : null}
    </Pressable>
  );
}
