import { useAskAgain } from "@porcelain/client";
import type { ShownQuestion } from "@porcelain/contracts";
import { Bubble, BubbleContent } from "@quintal/ui/shadcn/bubble";
import { Marker, MarkerContent, MarkerIcon } from "@quintal/ui/shadcn/marker";
import { Message, MessageContent, MessageFooter } from "@quintal/ui/shadcn/message";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";
import { WithCode } from "@/ui/with-code.tsx";
import { useLookingWords } from "./looking-at.ts";
import { type Opened, type Source, Sources } from "./sources.tsx";

export function Asked({
  question,
  projectId,
  opened,
  onOpen,
}: {
  question: ShownQuestion;
  projectId: string;
  opened: Opened;
  onOpen: (source: Source) => void;
}) {
  const looking = useLookingWords(question.lookingAt);
  return (
    <section aria-label={question.question} className="flex flex-col gap-4">
      <Message align="end">
        <MessageContent className="gap-1">
          <Bubble variant="secondary" align="end">
            <BubbleContent className="rounded-lg text-base whitespace-pre-wrap">
              {question.question}
            </BubbleContent>
          </Bubble>
          {looking ? <MessageFooter className="px-1 font-normal">{looking}</MessageFooter> : null}
        </MessageContent>
      </Message>
      <Message aria-live="polite">
        <MessageContent className="gap-3">
          <Answer question={question} projectId={projectId} opened={opened} onOpen={onOpen} />
        </MessageContent>
      </Message>
    </section>
  );
}

function Answer({
  question,
  projectId,
  opened,
  onOpen,
}: {
  question: ShownQuestion;
  projectId: string;
  opened: Opened;
  onOpen: (source: Source) => void;
}) {
  const { t } = useLanguage();
  const { answer, working, problem } = question;
  if (working) {
    return (
      <Marker>
        <MarkerIcon>
          <Spinner role="presentation" aria-label={undefined} />
        </MarkerIcon>
        <MarkerContent>{t("ask.working")}</MarkerContent>
      </Marker>
    );
  }
  if (answer === null) {
    return (
      <Unanswered
        projectId={projectId}
        id={question.id}
        timedOut={problem === "checker_timed_out"}
      />
    );
  }
  return (
    <>
      <Bubble variant="ghost">
        <BubbleContent className="text-base whitespace-pre-wrap">
          <WithCode text={answer} />
        </BubbleContent>
      </Bubble>
      <Sources question={question} opened={opened} onOpen={onOpen} />
    </>
  );
}

function Unanswered({
  projectId,
  id,
  timedOut,
}: {
  projectId: string;
  id: string;
  timedOut: boolean;
}) {
  const { t } = useLanguage();
  const again = useAskAgain(projectId);
  return (
    <Notice
      action={
        <Button compact loading={again.isPending} onClick={() => again.mutate(id)}>
          {t("app.retry")}
        </Button>
      }
    >
      {again.error ? (
        <Failure error={again.error} />
      ) : (
        t(timedOut ? "ask.timedOut" : "ask.unavailable")
      )}
    </Notice>
  );
}
