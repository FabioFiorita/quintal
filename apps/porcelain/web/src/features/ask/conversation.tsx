import { useAsk, useConversation } from "@porcelain/client";
import type { LookingAt } from "@porcelain/contracts";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@quintal/ui/shadcn/message-scroller";
import { Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { PullIcon } from "@/ui/icons.ts";
import { Quiet } from "@/ui/notice.tsx";
import { AskComposer } from "./ask-composer.tsx";
import { Asked } from "./asked.tsx";
import type { Opened, Source } from "./sources.tsx";

export function Conversation({
  projectId,
  topicId,
  lookingAt,
  opened,
  onOpen,
}: {
  projectId: string;
  topicId?: string;
  lookingAt: LookingAt;
  opened: Opened;
  onOpen: (source: Source) => void;
}) {
  const { t } = useLanguage();
  const query = useConversation(projectId, topicId);
  const ask = useAsk(projectId);
  const isWorking = query.data?.questions.some(({ working }) => working) ?? false;
  const send = (question: string, onAsked?: () => void) =>
    ask.mutate({ question, topicId, lookingAt }, { onSuccess: onAsked });
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Loaded query={query}>
          {({ conversation, questions }) =>
            questions.length === 0 ? (
              <Start
                examples={
                  lookingAt.path
                    ? [t("ask.example.file"), t("ask.example.why")]
                    : [t("ask.example.project"), t("ask.example.latest")]
                }
                disabled={ask.isPending}
                onAsk={send}
              />
            ) : (
              <MessageScrollerProvider key={conversation?.id} defaultScrollPosition="last-anchor">
                <MessageScroller>
                  <MessageScrollerViewport aria-label={t("ask.conversation")}>
                    <MessageScrollerContent className="mx-auto w-full max-w-3xl px-4 pt-4 pb-8">
                      {questions.map((question) => (
                        <MessageScrollerItem key={question.id} messageId={question.id} scrollAnchor>
                          <Asked
                            question={question}
                            projectId={projectId}
                            opened={opened}
                            onOpen={onOpen}
                          />
                        </MessageScrollerItem>
                      ))}
                    </MessageScrollerContent>
                  </MessageScrollerViewport>
                  <MessageScrollerButton>
                    <PullIcon aria-hidden="true" />
                    <span className="sr-only">{t("ask.toEnd")}</span>
                  </MessageScrollerButton>
                </MessageScroller>
              </MessageScrollerProvider>
            )
          }
        </Loaded>
      </div>
      <AskComposer
        draft={`ask ${projectId}`}
        lookingAt={lookingAt}
        isWorking={isWorking}
        isSending={ask.isPending}
        error={ask.error}
        onAsk={send}
      />
    </div>
  );
}

function Start({
  examples,
  disabled,
  onAsk,
}: {
  examples: readonly string[];
  disabled: boolean;
  onAsk: (question: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex h-full overflow-y-auto">
      <Quiet title={t("ask.start")}>
        <p className="text-muted-foreground">{t("ask.start.body")}</p>
        <div className="flex flex-col items-center gap-2">
          {examples.map((example) => (
            <Button key={example} disabled={disabled} onClick={() => onAsk(example)}>
              {example}
            </Button>
          ))}
        </div>
      </Quiet>
    </div>
  );
}
