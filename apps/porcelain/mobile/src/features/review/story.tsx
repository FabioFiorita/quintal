import { storyOf } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { View, Words } from "../../ui/index.ts";

export function Story({ detail, related }: { detail: TopicDetail; related: Changes["related"] }) {
  const { why, now } = storyOf(detail, related);
  if (!why && !now) return null;
  return (
    <View gap="tight" pad="side">
      {why ? <Words tone="quiet">{why}</Words> : null}
      {now ? <Words>{now}</Words> : null}
    </View>
  );
}
