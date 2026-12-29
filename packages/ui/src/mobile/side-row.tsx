import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./text.tsx";

export function SideRow({
  title,
  titleLines = 1,
  detail,
  label,
  picture,
  trailing,
  selected = false,
  onPress,
}: {
  title: string;
  titleLines?: number;
  detail?: ReactNode;
  label: string;
  picture?: ReactNode;
  trailing?: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-3 rounded-2xl px-2 py-1.5 ${selected ? "bg-selected/15 dark:bg-selected/25" : "active:bg-muted"}`}
    >
      {picture}
      <View className="flex-1">
        <Text lines={titleLines}>{title}</Text>
        {typeof detail === "string" ? (
          <Text variant="quiet" lines={1}>
            {detail}
          </Text>
        ) : (
          detail
        )}
      </View>
      {trailing === undefined ? null : <Text variant="quiet">{trailing}</Text>}
    </Pressable>
  );
}
