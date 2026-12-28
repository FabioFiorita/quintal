import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { BottomRoom } from "./room.tsx";

export function Chip({
  label,
  hint,
  selected = false,
  mono = false,
  mark,
  onPress,
}: {
  label: string;
  hint?: string;
  selected?: boolean;
  mono?: boolean;
  mark?: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected }}
      hitSlop={{ top: 5, bottom: 5 }}
      onPress={onPress}
      className={`min-h-9 max-w-72 shrink flex-row items-center gap-2 rounded-lg px-3 ${selected ? "bg-foreground" : "bg-pick active:bg-edge"}`}
    >
      {mark}
      <Text
        numberOfLines={1}
        className={`shrink text-[13px] ${mono ? "font-mono" : "font-sans font-medium"} ${selected ? "text-paper" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({
  label,
  bottom = false,
  children,
}: {
  label: string;
  bottom?: boolean;
  children: ReactNode;
}) {
  const row = (
    <ScrollView
      horizontal
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      className="grow-0"
      contentContainerClassName="items-center gap-2 px-4 py-2"
    >
      {children}
    </ScrollView>
  );
  if (!bottom) return <View className="border-b border-border">{row}</View>;
  return (
    <View className="border-t border-border bg-sunk">
      {row}
      <BottomRoom />
    </View>
  );
}
