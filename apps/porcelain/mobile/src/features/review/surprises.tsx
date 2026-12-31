import { surprisesByKind, writerOf } from "@porcelain/client";
import {
  type Changes,
  type ChangeScope,
  type Comment,
  isUndecidedAlert,
  type TopicDetail,
} from "@porcelain/contracts";
import { Fragment } from "react";
import { View } from "react-native";
import { Button, Icon, Row, Rows, StatusText, Text, useLanguage } from "../../ui/index.ts";
import { AlertChoices } from "../comments/alert-choices.tsx";
import { useCommentSheet } from "../comments/open-comment.ts";
import { DeliveryState } from "../comments/thread.tsx";
import { usePlace } from "../topic/place.ts";

export function Surprises({
  detail,
  related,
  scope,
}: {
  detail: TopicDetail;
  related: Changes["related"];
  scope: ChangeScope;
}) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  const standing = surprisesByKind(t, related?.surprises ?? [], detail.comments);
  if (standing.length === 0) return null;
  return (
    <View className="gap-2">
      <View className="px-3">
        <Text variant="heading">{t("surprises.title")}</Text>
        {detail.topic.asked ? null : <Text variant="quiet">{t("surprises.noRequest")}</Text>}
      </View>
      <Rows>
        {standing.flatMap(({ title, lines }) =>
          lines.map(({ text, path, line, side, opinion }, index) => {
            const before = side === "before" ? side : undefined;
            return (
              <Fragment key={text}>
                <Row
                  label={`${title}: ${text}`}
                  selected={
                    beside && target.path === path && target.from === line && target.side === before
                  }
                  onPress={() => prove({ scope, path, from: line, side: before })}
                >
                  <View className="flex-1 gap-0.5 py-2">
                    {index === 0 ? <StatusText tone="amber">{title}</StatusText> : null}
                    <Text>{text}</Text>
                  </View>
                  <Icon name="next" size={18} tone="quiet" />
                </Row>
                {opinion ? <Opinion comment={opinion} detail={detail} /> : null}
              </Fragment>
            );
          }),
        )}
      </Rows>
    </View>
  );
}

function Opinion({ comment, detail }: { comment: Comment; detail: TopicDetail }) {
  const { t } = useLanguage();
  const { read } = useCommentSheet();
  const { id, topicId, messages } = comment;
  const reply = (
    <Button
      kind="secondary"
      size="compact"
      label={t("comment.reply")}
      onPress={() => read(topicId, [id])}
    />
  );
  return (
    <View className="gap-3 border-b border-border bg-muted/40 px-3 py-3">
      {messages.map(({ body, writtenAt }, index) =>
        index === 0 ? null : (
          <View key={writtenAt} className="gap-0.5">
            <Text variant="label">{writerOf(t, detail.topic, comment, index)}</Text>
            <Text selectable>{body.replaceAll("`", "")}</Text>
          </View>
        ),
      )}
      <DeliveryState comment={comment} />
      {isUndecidedAlert(comment) ? (
        <AlertChoices comment={comment}>{reply}</AlertChoices>
      ) : (
        <View className="self-start">{reply}</View>
      )}
    </View>
  );
}
