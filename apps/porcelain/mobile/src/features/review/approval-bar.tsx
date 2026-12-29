import type { Approval } from "@porcelain/client";
import type { Comment, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Bar, Button, NoteRow, Rows, Text } from "../../ui/index.ts";
import { useNoteWords } from "../comments/note-words.ts";
import { useCommentSheet } from "../comments/open-comment.ts";
import { DeliveryState } from "../comments/thread.tsx";
import { ApproveSheet } from "./approve-sheet.tsx";

export const hasApprovalBar = ({ comment, canApprove }: Approval) =>
  comment !== undefined || canApprove;

export function ApprovalBar({ detail, approval }: { detail: TopicDetail; approval: Approval }) {
  const { t } = useLanguage();
  const [asking, setAsking] = useState<string>();
  const { state, words = "", comment, canApprove, unread } = approval;
  const { topic } = detail;
  if (!hasApprovalBar(approval)) return null;
  const approve = canApprove ? (
    <Button
      kind={unread.length === 0 ? "primary" : "secondary"}
      size="compact"
      label={t(state === "moved" ? "approve.again" : "approve.approve")}
      onPress={() => setAsking(topic.headSha)}
    />
  ) : null;
  return (
    <Bar>
      {!comment ? (
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <Text variant="label">{words}</Text>
          </View>
          {approve}
        </View>
      ) : state === "undelivered" ? (
        <>
          <Text variant="label" live>
            {words}
          </Text>
          <DeliveryState comment={comment} />
        </>
      ) : (
        <>
          <Given approval={approval} comment={comment} />
          {approve}
        </>
      )}
      <ApproveSheet
        approval={approval}
        topic={topic}
        seenSha={asking}
        onClose={() => {
          setAsking(undefined);
          approval.forget();
        }}
      />
    </Bar>
  );
}

function Given({
  approval: { state, words = "" },
  comment,
}: {
  approval: Approval;
  comment: Comment;
}) {
  const { id, topicId, messages, unseen } = comment;
  const note = useNoteWords(topicId)(comment);
  const { read } = useCommentSheet();
  const look =
    state === "moved"
      ? ({ icon: "alert", tone: "amber" } as const)
      : ({ icon: "check", tone: unseen ? "amber" : "celadon" } as const);
  return (
    <Rows>
      <NoteRow
        words={words}
        state={messages.length > 1 ? note.words : note.state}
        {...look}
        onPress={() => read(topicId, [id])}
      />
    </Rows>
  );
}
