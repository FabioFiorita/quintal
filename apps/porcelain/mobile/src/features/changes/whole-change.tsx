import { wholeChange } from "@porcelain/client";
import { isApproval, type TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Button, View, Words } from "../../ui/index.ts";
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
    <View ground="sunk" pad="all" gap="regular">
      <View gap="small">
        <Words face="strong" heading>
          {t("whole.title")}
        </Words>
        <GroupMarks files={[]} attached={attached} comments={onBrief} />
      </View>
      <CommentRows
        topicId={topic.id}
        comments={elsewhere.filter((comment) => comment !== inTheBar)}
        onOpen={(id) => read(topic.id, [id])}
      />
      <Button
        kind="secondary"
        size="compact"
        label={t("comment.whole")}
        onPress={() => write(topic.id, { on: "topic" })}
      />
    </View>
  );
}
