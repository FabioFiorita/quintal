import { Text } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { View } from "react-native";

export function DoseName({ name, strength }: { name: string; strength?: string | null }) {
  return (
    <View className="flex-row flex-wrap items-baseline gap-x-1">
      <View className="max-w-full">
        <Text variant="label" lines={2}>
          {name}
        </Text>
      </View>
      {strength ? <Text variant="quiet">{strength}</Text> : null}
    </View>
  );
}

export function Facts({ facts }: { facts: readonly string[] }) {
  return facts.map((fact, index) => (
    <Text key={`${index}:${fact}`} variant="quiet">
      {fact}
    </Text>
  ));
}

export interface Details {
  readonly text: string | null;
  readonly value?: string | null;
  readonly note?: string | null;
}

export function detailList({ text, value, note }: Details) {
  return [text, value, note].filter((detail): detail is string => Boolean(detail));
}

export function DetailLines({ details, lead }: { details: Details; lead?: ReactNode }) {
  const first = lead ?? (details.text ? <Text variant="quiet">{details.text}</Text> : null);
  const value = details.value ? <Text variant="quiet">{details.value}</Text> : null;
  return (
    <>
      {first ? (
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 shrink">{first}</View>
          {value}
        </View>
      ) : (
        value
      )}
      {details.note ? <Text variant="quiet">{details.note}</Text> : null}
    </>
  );
}
