import {
  approvalWords,
  useCommentsBeingSent,
  useDelivery,
  useIsComputerOff,
  useSettleComment,
  useTopic,
  useWriting,
  writerOf,
} from "@porcelain/client";
import {
  asksPerson,
  type Comment,
  isSettled,
  isUndecidedAlert,
  notReceived,
} from "@porcelain/contracts";
import { Bubble, BubbleContent } from "@quintal/ui/shadcn/bubble";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { Marker, MarkerContent, MarkerIcon } from "@quintal/ui/shadcn/marker";
import { Message, MessageContent, MessageGroup, MessageHeader } from "@quintal/ui/shadcn/message";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { useState, type ReactNode } from "react";
import { useDates } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { CheckIcon, ChevronRightIcon, CircleAlertIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { center, reveal } from "@/ui/reveal.ts";
import { Composer } from "./composer.tsx";
import { useSeen } from "./use-seen.ts";

export function CommentThread({
  comment,
  onlyAnswers,
  children,
}: {
  comment: Comment;
  onlyAnswers?: boolean;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const { topicId, place } = usePlace();
  const { messages } = comment;
  const isBeingSent = useCommentsBeingSent(topicId).has(comment.id);
  const done = isSettled(comment);
  const [folded, setFolded] = useState(done);
  const words = messages.at(-1)?.body ?? "";
  const thread = (
    <div className="flex max-w-2xl flex-col gap-3">
      {children}
      <Messages comment={comment} onlyAnswers={onlyAnswers} />
      <DeliveryState comment={comment} />
      <Answering comment={comment} onDone={() => setFolded(true)} />
    </div>
  );
  return (
    <section
      ref={place.comment === comment.id ? center : isBeingSent ? reveal : undefined}
      className="scroll-my-5"
      aria-label={
        approvalWords(t, comment) ?? t("comment.thread", { words: messages[0]?.body ?? "" })
      }
    >
      {done ? (
        <Collapsible open={!folded} onOpenChange={(open) => setFolded(!open)}>
          <Marker render={<CollapsibleTrigger className="group/fold min-h-8" />}>
            <MarkerIcon>
              <CheckIcon className="text-celadon-ink" />
            </MarkerIcon>
            <MarkerContent className="flex-1 truncate">
              <span className="font-medium text-foreground">{t("comment.done")}</span>{" "}
              {folded ? words : null}
            </MarkerContent>
            <ChevronRightIcon
              aria-hidden="true"
              className="shrink-0 transition-transform group-aria-expanded/fold:rotate-90"
            />
          </Marker>
          <CollapsibleContent className="pt-2">{thread}</CollapsibleContent>
        </Collapsible>
      ) : (
        thread
      )}
    </section>
  );
}

export function Messages({
  comment,
  onlyAnswers,
}: {
  comment: Comment;
  onlyAnswers?: boolean | undefined;
}) {
  const { messages } = comment;
  const latest = useSeen(comment);
  const { t } = useLanguage();
  const dates = useDates();
  const { topicId } = usePlace();
  const topic = useTopic(topicId).data?.topic;
  return (
    <MessageGroup className="gap-3" aria-live="polite">
      {messages.map(({ by, body, writtenAt }, index) => {
        if (onlyAnswers && index === 0) return null;
        const isAgent = by === "agent";
        const said = (index === 0 && approvalWords(t, comment)) || body;
        return (
          <Message key={writtenAt} ref={index === messages.length - 1 ? latest : undefined}>
            <MessageContent className="gap-1">
              <MessageHeader className="gap-2 px-0">
                <span className="text-foreground">{writerOf(t, topic, comment, index)}</span>
                <span className="font-normal">{dates.moment(writtenAt)}</span>
              </MessageHeader>
              <Bubble variant={isAgent ? "outline" : "secondary"} className="max-w-full">
                <BubbleContent
                  className={`rounded-lg whitespace-pre-wrap ${isAgent ? "bg-raised!" : "bg-foreground/5!"}`}
                >
                  {isAgent ? <WithCode text={body} /> : said}
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        );
      })}
    </MessageGroup>
  );
}

function WithCode({ text }: { text: string }) {
  return text.split(/`([^`\n]+)`/).map((part, index) =>
    index % 2 ? (
      <code key={index} className="rounded-sm bg-muted px-1 font-mono text-[0.9em]">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

export function DeliveryState({ comment }: { comment: Comment }) {
  const { t } = useLanguage();
  const delivery = useDelivery(t, comment);
  if (!delivery) return null;
  const { state, words } = delivery;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Marker role="status" className="w-auto flex-1 basis-56">
          <MarkerIcon>
            {state === "sending" ? (
              <Spinner role="presentation" aria-label={undefined} />
            ) : state === "arrived" ? (
              <CheckIcon className="text-celadon-ink" />
            ) : (
              <CircleAlertIcon className="text-amber-ink" />
            )}
          </MarkerIcon>
          <MarkerContent className={state === "waiting" ? "text-amber-ink" : undefined}>
            {words}
          </MarkerContent>
        </Marker>
        {state === "waiting" ? (
          <span className="flex gap-2">
            {delivery.copyText ? (
              <CopyButton
                text={delivery.copyText}
                copy={t("send.copy")}
                copied={t("send.copied")}
              />
            ) : null}
            {delivery.canSend ? (
              <Button compact variant="default" onClick={delivery.send}>
                {t("app.retry")}
              </Button>
            ) : null}
          </span>
        ) : null}
      </div>
      {delivery.error ? (
        <Notice>
          <Failure error={delivery.error} />
        </Notice>
      ) : null}
    </>
  );
}

export function Answering({ comment, onDone }: { comment: Comment; onDone?: () => void }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const isOff = useIsComputerOff(topicId);
  const settle = useSettleComment(topicId);
  const [writing, setWriting] = useState(false);
  const { id, target, messages } = comment;
  const done = isSettled(comment);
  const last = messages.at(-1);
  const unread = last && notReceived(last) ? last.body : undefined;
  if (writing) {
    return (
      <Composer
        about={{ commentId: id, target }}
        draft={`${topicId} ${id}`}
        start={unread}
        onClose={() => setWriting(false)}
      />
    );
  }
  if (isOff) return null;
  if (asksPerson(comment)) return <Choices comment={comment} onWrite={() => setWriting(true)} />;
  const isAlert = isUndecidedAlert(comment);
  if (isAlert && unread !== undefined) return null;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {isAlert ? <FixIt comment={comment} /> : null}
        <Button
          compact
          variant={isAlert ? "outline" : "ghost"}
          loading={settle.isPending}
          onClick={() =>
            settle.mutate({ commentId: id, done: !done }, { onSuccess: done ? undefined : onDone })
          }
          className={isAlert ? undefined : "order-last"}
        >
          {t(done ? "comment.reopen" : isAlert ? "alert.leave" : "comment.markDone")}
        </Button>
        <Button compact onClick={() => setWriting(true)}>
          {t(unread === undefined ? "comment.reply" : "comment.edit")}
        </Button>
      </div>
      {settle.error ? (
        <Notice>
          <Failure error={settle.error} />
        </Notice>
      ) : null}
    </>
  );
}

function FixIt({ comment: { id, target } }: { comment: Comment }) {
  const { t } = useLanguage();
  const { saving, error, send } = useWriting(usePlace().topicId);
  return (
    <>
      <Button
        compact
        variant="default"
        loading={saving}
        onClick={() => send({ commentId: id, target, body: t("alert.fix.said") }, () => {})}
      >
        {t("alert.fix")}
      </Button>
      {error ? (
        <Notice className="order-last basis-full">
          <Failure error={error} />
        </Notice>
      ) : null}
    </>
  );
}

function Choices({ comment, onWrite }: { comment: Comment; onWrite: () => void }) {
  const { t } = useLanguage();
  const { saving, error, send } = useWriting(usePlace().topicId);
  const [pressed, setPressed] = useState<string>();
  const { id, target, choices, recommended } = comment;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {choices?.map((body) => (
          <Button
            key={body}
            variant={body === recommended ? "default" : "outline"}
            loading={saving && pressed === body}
            disabled={saving}
            onClick={() => {
              setPressed(body);
              send({ commentId: id, target, body }, () => {});
            }}
            className="h-auto min-h-8 py-1.5 text-left whitespace-normal"
          >
            {body}
            {body === recommended ? (
              <span className="font-normal opacity-70">{t("question.recommended")}</span>
            ) : null}
          </Button>
        ))}
        <Button variant="ghost" disabled={saving} onClick={onWrite}>
          {t("question.other")}
        </Button>
      </div>
      {error ? (
        <Notice>
          <Failure error={error} />
        </Notice>
      ) : null}
    </>
  );
}
