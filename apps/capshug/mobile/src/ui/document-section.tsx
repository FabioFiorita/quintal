import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@quintal/ui/mobile";

export function DocumentSection({
  title,
  paragraphs,
  children,
}: {
  title: string;
  paragraphs: readonly string[];
  children?: ReactNode;
}) {
  return (
    <View className="gap-2">
      <Text variant="heading">{title}</Text>
      {paragraphs.map((paragraph) => (
        <Text key={paragraph} selectable>
          {paragraph}
        </Text>
      ))}
      {children}
    </View>
  );
}
