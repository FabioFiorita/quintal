import {
  approvalWords,
  useSeeComment,
  useSettleComment,
  useDelivery,
  writerOf,
} from "@porcelain/client";
import {
  asksPerson,
  type Comment,
  hasArrived,
  isApproval,
  isSettled,
  isUndecidedAlert,
  notReceived,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { View, type TextInputInstance } from "react-native";
import {
  AppBubble,
  Button,
  ChatScreen,
  copyToPhone,
  Even,
  Icon,
  PersonBubble,
  ReadFromHere,
  Text,
  useFocusOnceOpen,
  useLooking,
  useWhenReady,
  useLanguage,
} from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { Failure } from "../loaded.tsx";
import { About } from "./about.tsx";
import { AlertChoices } from "./alert-choices.tsx";
import { ChangedLines } from "./changed-lines.tsx";
import { Composer } from "./composer.tsx";
import { useDraft } from "./drafts.ts";
import { QuestionChoices } from "./question-choices.tsx";

export function Thread({
  comment,
  detail,
  onShow,
  onDone,
}: {
  comment: Comment;
  detail: TopicDetail;
  onShow: (() => void) | undefined;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const { id, topicId, messages, unseen } = comment;
  const see = useSeeComment(topicId);
  useWhenReady(useLooking() && unseen ? messages.length : undefined, () => see.mutate(id));
  const latest = messages.length - 1;
  const undelivered = isApproval(comment) && !hasArrived(comment);
  return (
    <ChatScreen footer={undelivered ? null : <Answering comment={comment} onDone={onDone} />}>
      <About
        target={comment.target}
        detail={detail}
        changed={<ChangedLines comment={comment} />}
        onShow={onShow}
      />
      <View className="gap-5">
        {messages.map(({ by, body, writtenAt }, index) => (
          <View key={writtenAt}>
            {index === latest && index > 0 ? <ReadFromHere /> : null}
            <Said
              mine={by !== "agent"}
              name={writerOf(t, detail.topic, comment, index)}
              when={dates.moment(writtenAt)}
            >
              {(index === 0 && (approvalWords(t, comment) ?? alertWords(comment))) || body}
            </Said>
          </View>
        ))}
      </View>
      <DeliveryState comment={comment} />
    </ChatScreen>
  );
}

const alertWords = ({ alert, messages }: Comment) =>
  alert && [messages[0]?.body, alert.why].join("\n\n");

function Said({
  mine,
  name,
  when,
  children,
}: {
  mine: boolean;
  name: string;
  when: string;
  children: string;
}) {
  return (
    <View className="gap-1">
      <View className={`flex-row items-baseline gap-2 ${mine ? "self-end" : "pl-10"}`}>
        <Text variant="label">{name}</Text>
        <Text variant="quiet">{when}</Text>
      </View>
      {mine ? (
        <PersonBubble>{children}</PersonBubble>
      ) : (
        <AppBubble>
          <Text fill selectable>
            {children.split(/`([^`\n]+)`/).map((part, index) =>
              index % 2 ? (
                <Text key={index} variant="code">
                  {part}
                </Text>
              ) : (
                part
              ),
            )}
          </Text>
        </AppBubble>
      )}
    </View>
  );
}

const looks = {
  sending: { name: "sync", tone: "quiet" },
  waiting: { name: "alert", tone: "amber" },
  arrived: { name: "check", tone: "celadon" },
} as const;

export function DeliveryState({ comment }: { comment: Comment }) {
  const { t } = useLanguage();
  const delivery = useDelivery(t, comment);
  const [copied, setCopied] = useState(false);
  if (!delivery) return null;
  const { state, words, error } = delivery;
  const waits = state === "waiting";
  const copyText = waits ? delivery.copyText : undefined;
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <Icon {...looks[state]} />
        <View className="flex-1">
          <Text live>{words}</Text>
        </View>
      </View>
      {error ? <Failure error={error} /> : null}
      {waits ? (
        <Even>
          {copyText ? (
            <Button
              kind="secondary"
              size="compact"
              label={t(copied ? "send.copied" : "send.copy")}
              onPress={() => void copyToPhone(copyText).then(setCopied)}
            />
          ) : null}
          {delivery.canSend ? (
            <Button size="compact" label={t("app.retry")} onPress={delivery.send} />
          ) : null}
        </Even>
      ) : null}
    </View>
  );
}

function Answering({ comment, onDone }: { comment: Comment; onDone: () => void }) {
  const { t } = useLanguage();
  const { id, topicId, target, messages } = comment;
  const settle = useSettleComment(topicId);
  const done = isSettled(comment);
  const last = messages.at(-1);
  const unread = last && notReceived(last) ? last.body : undefined;
  const { text } = useDraft({ id, topicId });
  const [editing, setEditing] = useState<"resumed" | "asked" | false>(text !== "" && "resumed");
  const field = useFocusOnceOpen<TextInputInstance>(text !== "");
  useWhenReady(editing === "asked" || undefined, () => field.current?.focus());
  const writes = done ? text !== "" : unread === undefined || editing !== false;
  const isAlert = isUndecidedAlert(comment);
  if (isAlert && unread !== undefined) return null;
  return (
    <>
      {settle.error ? <Failure error={settle.error} /> : null}
      {isAlert ? (
        <AlertChoices comment={comment} onLeft={onDone} />
      ) : asksPerson(comment) ? (
        <QuestionChoices comment={comment} />
      ) : (
        <Even>
          {writes || done ? null : (
            <Button
              kind="secondary"
              size="compact"
              label={t("comment.edit")}
              onPress={() => setEditing("asked")}
            />
          )}
          {isApproval(comment) ? null : (
            <Button
              kind="secondary"
              size="compact"
              label={t(done ? "comment.reopen" : "comment.markDone")}
              loading={settle.isPending}
              onPress={() =>
                settle.mutate({ commentId: id, done: !done }, done ? {} : { onSuccess: onDone })
              }
            />
          )}
        </Even>
      )}
      {writes ? (
        <Composer
          ref={field}
          draft={id}
          topicId={topicId}
          about={{ commentId: id, target }}
          start={unread}
          onKept={() => setEditing(false)}
        />
      ) : null}
    </>
  );
}
