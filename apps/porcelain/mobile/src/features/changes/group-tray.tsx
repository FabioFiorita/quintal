import {
  commentsOnGroup,
  describeGroup,
  type FileGroup,
  targetOnGroup,
  useComments,
} from "@porcelain/client";
import { View } from "react-native";
import { Button, Icon, Rows, Text, useLanguage } from "../../ui/index.ts";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useCommentSheet } from "../comments/open-comment.ts";
import { Facts } from "../facts.tsx";
import { usePlace } from "../topic/place.ts";
import { GroupMarks } from "./group-marks.tsx";
import { GroupPart } from "./group-part.tsx";
import type { Review } from "./use-review.ts";

export function GroupTray({ group, review }: { group: FileGroup; review: Review }) {
  const language = useLanguage();
  const { t } = language;
  const { title, summary, facts, state, parts, done } = describeGroup(language, group);
  const { topicId } = usePlace();
  const { read, write } = useCommentSheet();
  const comments = commentsOnGroup(useComments(topicId), group);
  return (
    <View className="gap-2">
      <View className="gap-1 px-3">
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Text variant={review.byChange ? "heading" : "section"}>{title}</Text>
          </View>
          {done ? <Icon name="check" size={18} tone="celadon" /> : null}
        </View>
        {summary ? <Text variant="quiet">{summary}</Text> : null}
        <Facts facts={facts} />
        <GroupMarks
          files={group.every}
          attached={review.attachedTo(group.key)}
          comments={comments}
        />
      </View>
      <Rows>
        {parts.map((part) => (
          <GroupPart key={part.key} part={part} review={review} />
        ))}
      </Rows>
      <CommentRows topicId={topicId} comments={comments} onOpen={(id) => read(topicId, [id])} />
      <View className="flex-row flex-wrap items-center justify-between gap-2 pl-3">
        <Text variant="quiet">{state}</Text>
        <View className="flex-row flex-wrap gap-2">
          <Button
            kind="secondary"
            size="compact"
            label={t("claim.comment")}
            onPress={() => write(topicId, targetOnGroup(group))}
          />
          <Button
            kind="secondary"
            size="compact"
            label={t(done ? "changes.unmark" : "changes.group.mark")}
            onPress={() => (done ? review.mark(group.every, false) : review.finish(group))}
          />
        </View>
      </View>
    </View>
  );
}
