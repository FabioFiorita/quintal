import type { TopicDetail } from "@porcelain/contracts";
import { View, Words } from "../../ui/index.ts";

export function TopicTitle({ detail: { topic, project } }: { detail: TopicDetail }) {
  return (
    <View>
      <Words face="heading" lines={1} heading>
        {topic.title}
      </Words>
      <Words size="tiny" tone="quiet" lines={1}>
        {`${project.name}${topic.prNumber ? `   #${topic.prNumber}` : ""}`}
      </Words>
    </View>
  );
}
