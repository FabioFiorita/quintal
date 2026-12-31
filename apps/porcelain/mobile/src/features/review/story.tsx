import { sizeWords } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import { Text, useLanguage } from "../../ui/index.ts";

export function Story({ detail: { topic }, changes }: { detail: TopicDetail; changes?: Changes }) {
  const language = useLanguage();
  const size = changes && sizeWords(language, changes);
  const { why, now } = topic.story ?? {};
  if (!why && !now && !size) return null;
  return (
    <View className="gap-1">
      {why ? <Text variant="quiet">{why}</Text> : null}
      {now ? <Text>{now}</Text> : null}
      {size ? <Text variant="quiet">{size}</Text> : null}
    </View>
  );
}
