import { listChatWords, type ListChatBubble, type useListChat } from "@tastik/client";
import { limits, type ListDetail } from "@tastik/contracts";
import { useMessage } from "@quintal/integrations/speech/message";
import type { ReactNode } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  AppBubble,
  Button,
  ChatAnswers,
  ChatScreen,
  FromApp,
  ListeningScreen,
  MessageField,
  PersonBubble,
  ReadFromHere,
  Tally,
  Text,
  ThinkingBubble,
  useLanguage,
} from "../../ui/index.ts";
import { useAiConsent } from "../ai/consent.ts";
import { aiProblemMessage, changeProblem } from "../lists/problems.ts";
import { DraftCard } from "./draft-card.tsx";

const mark = <Tally count={5} width={30} />;
const expectedReply = 4000;

export function ListChat({
  chat,
  message,
  wayChoice,
  onNameIt,
  onCreated,
}: {
  chat: Chat;
  message: Message;
  wayChoice: ReactNode;
  onNameIt: () => void;
  onCreated: (list: ListDetail) => void;
}) {
  const { t } = useLanguage();
  const afterConsent = useAiConsent();
  const { bubbles } = chat;
  const words = listChatWords(t, chat);

  function send(tapped?: string) {
    void afterConsent((permission) => {
      const written = message.take();
      chat.send(tapped ?? written, permission);
    });
  }

  if (message.listening) {
    return (
      <ListeningScreen
        title={t("dictation.listening")}
        heard={message.text}
        footer={<Button label={t("dictation.stop")} icon="stop" onPress={message.stop} />}
      />
    );
  }

  return (
    <ChatScreen
      footer={
        <ChatFooter chat={chat} message={message} onSend={() => send()} onCreated={onCreated} />
      }
    >
      {bubbles.length === 0 ? (
        <>
          <ReadFromHere />
          {wayChoice}
          <AppBubble mark={mark}>{t("listChat.hello")}</AppBubble>
          <TapToSay texts={words.examples} onSay={send} />
        </>
      ) : null}
      {bubbles.map((bubble, index) => (
        <Bubble key={index} bubble={bubble} />
      ))}
      {chat.reading ? (
        <ThinkingBubble mark={mark} {...words.thinking} expected={expectedReply} />
      ) : null}
      {chat.readingError ? <Unanswered chat={chat} onNameIt={onNameIt} /> : null}
      {chat.suggestions.length > 0 && !chat.creating ? (
        <TapToSay texts={chat.suggestions} onSay={send} />
      ) : null}
    </ChatScreen>
  );
}

function Bubble({ bubble }: { bubble: ListChatBubble }) {
  const { t } = useLanguage();
  switch (bubble.kind) {
    case "person":
      return <PersonBubble>{bubble.text}</PersonBubble>;
    case "reply":
      return <AppBubble mark={mark}>{bubble.text}</AppBubble>;
    case "draft":
      return (
        <FromApp>
          <DraftCard list={bubble.list} />
        </FromApp>
      );
    case "earlierDraft":
      return (
        <FromApp>
          <Text variant="quiet">{t("listChat.earlier", { name: bubble.name })}</Text>
        </FromApp>
      );
  }
}

type Chat = ReturnType<typeof useListChat>;
type Message = ReturnType<typeof useListMessage>;
type Send = (text: string) => void;

function TapToSay({ texts, onSay }: { texts: readonly string[]; onSay: Send }) {
  return (
    <FromApp>
      <ChatAnswers answers={texts.map((text) => ({ label: text, onPress: () => onSay(text) }))} />
    </FromApp>
  );
}

function Unanswered({ chat, onNameIt }: { chat: Chat; onNameIt: () => void }) {
  const { t, locale } = useLanguage();
  const { failed } = listChatWords(t, chat);
  const problem = aiProblemMessage(t, locale, chat.readingError, failed);
  if (problem === undefined) return null;
  const nameIt = { label: t("lists.nameIt"), onPress: onNameIt };
  return (
    <>
      <AppBubble mark={mark}>{problem}</AppBubble>
      <FromApp>
        <ChatAnswers
          answers={[
            { label: t("app.retry"), onPress: chat.retry },
            ...(chat.draft ? [] : [nameIt]),
          ]}
        />
      </FromApp>
    </>
  );
}

function ChatFooter({
  chat,
  message,
  onSend,
  onCreated,
}: {
  chat: Chat;
  message: Message;
  onSend: () => void;
  onCreated: (list: ListDetail) => void;
}) {
  const { t } = useLanguage();
  const problem = message.problem ?? changeProblem(t, chat.creatingError, "app.unexpectedError");
  const ready = chat.draft !== undefined && !chat.reading && message.text.trim() === "";
  return (
    <>
      {problem ? <Text variant="error">{problem}</Text> : null}
      {ready ? (
        <Button
          label={t("listChat.create")}
          loading={chat.creating}
          onPress={() => chat.create(onCreated)}
        />
      ) : null}
      <MessageField
        labels={{
          message: t("listChat.message"),
          send: t("listChat.send"),
          speak: t("dictation.start"),
        }}
        text={message.text}
        placeholder={listChatWords(t, chat).placeholder}
        locked={chat.reading || chat.creating}
        onChange={message.type}
        onSend={onSend}
        onListen={message.supported ? message.listen : undefined}
      />
    </>
  );
}

export function useListMessage() {
  const { t, locale } = useLanguage();
  const { speech } = useIntegrations();
  return useMessage({
    speech,
    language: locale,
    limit: limits.descriptionLength,
    problemText: (code) => t(`dictation.error.${code}`),
  });
}
