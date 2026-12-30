import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../../ui/index.ts";

export function Titled({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      <View className="px-3">
        <Text variant="section">{title}</Text>
      </View>
      {children}
      {note ? <Note text={note} /> : null}
    </View>
  );
}

export function Note({ text }: { text: string }) {
  return (
    <View className="px-3">
      <Text variant="quiet">{text}</Text>
    </View>
  );
}
