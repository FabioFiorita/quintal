import type { Changes, TopicDetail } from "@porcelain/contracts";

export function storyOf({ topic }: Pick<TopicDetail, "topic">, related: Changes["related"]) {
  return topic.story ?? related?.story ?? { why: "", now: topic.summary };
}
