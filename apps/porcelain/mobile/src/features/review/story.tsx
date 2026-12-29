import { storyOf } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import { Text } from "../../ui/index.ts";

export function Story({ detail, related }: { detail: TopicDetail; related: Changes["related"] }) {
  const { why, now } = storyOf(detail, related);
  if (!why && !now) return null;
  return (
    <View className="gap-1">
      {why ? <Text variant="quiet">{why}</Text> : null}
      {now ? <Text>{now}</Text> : null}
    </View>
  );
}
