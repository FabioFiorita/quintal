import type { TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import { Text } from "../../ui/index.ts";

export function TopicTitle({ detail: { topic, project } }: { detail: TopicDetail }) {
  return (
    <View>
      <Text variant="label" lines={1}>
        {topic.title}
      </Text>
      <Text variant="quiet" lines={1}>
        {`${project.name}${topic.prNumber ? `   #${topic.prNumber}` : ""}`}
      </Text>
    </View>
  );
}
