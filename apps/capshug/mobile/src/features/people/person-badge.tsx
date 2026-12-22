import { View } from "react-native";
import { Text } from "../../ui/index.ts";
import type { ShownPerson } from "./people.ts";

function initial(label: string) {
  return Array.from(label.trim())[0]?.toLocaleUpperCase() ?? "";
}

export function PersonAvatar({ label }: { label: string }) {
  return (
    <View aria-hidden className="size-9 items-center justify-center rounded-full bg-selected/15">
      <Text variant="label" largestScale={1.2}>
        {initial(label)}
      </Text>
    </View>
  );
}

export function PersonHeading({ person }: { person: ShownPerson }) {
  return (
    <View className="flex-row items-center gap-3">
      <PersonAvatar label={person.label} />
      <View className="min-w-0 flex-1">
        <Text variant="heading" lines={1}>
          {person.label}
        </Text>
      </View>
    </View>
  );
}

export function PersonTag({ label }: { label: string }) {
  return (
    <View className="min-w-0 shrink rounded-full bg-selected/15 px-2 py-0.5">
      <Text variant="label" lines={1}>
        {label}
      </Text>
    </View>
  );
}
