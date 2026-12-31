import { groupWords, wholeChange } from "@porcelain/client";
import { isApproval, type TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useCommentSheet } from "../comments/open-comment.ts";
import { GroupMarks } from "./group-marks.tsx";
import type { Review } from "./use-review.ts";

export function WholeChange({ detail, review }: { detail: TopicDetail; review: Review }) {
  const { t } = useLanguage();
  const { read, write } = useCommentSheet();
  const { topic } = detail;
  const { attached, onBrief, elsewhere } = wholeChange(t, detail, review);
  const inTheBar = detail.comments.findLast(isApproval);
  return (
    <View className="gap-3">
      <View className="gap-2 px-3">
        <Text variant="heading">{t("whole.title")}</Text>
        <GroupMarks files={[]} attached={attached} comments={onBrief} />
      </View>
      <CommentRows
        topicId={topic.id}
        comments={elsewhere.filter((comment) => comment !== inTheBar)}
        aboutOf={({ target }) => groupWords(t, target)}
        onOpen={(id) => read(topic.id, [id])}
      />
      <Button
        kind="secondary"
        label={t("comment.whole")}
        onPress={() => write(topic.id, { on: "topic" })}
      />
    </View>
  );
}
