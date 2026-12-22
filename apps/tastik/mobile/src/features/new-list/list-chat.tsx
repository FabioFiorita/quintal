import { useListChat, type ListChatTurn } from "@tastik/client";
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
import { useDiscardChanges } from "../../ui/discard-changes.ts";
import { useAiConsent } from "../ai/consent.ts";
import { aiProblemMessage, changeProblem } from "../lists/problems.ts";
import { DraftCard } from "./draft-card.tsx";

const mark = <Tally count={5} width={30} />;
const expectedReply = 4000;

function Turn({ turn, latest }: { turn: ListChatTurn; latest: boolean }) {
  const { t } = useLanguage();
  if (turn.from === "person") return <PersonBubble>{turn.text}</PersonBubble>;
  return (
    <>
      {turn.list === null ? null : (
        <FromApp>
          {latest ? (
            <DraftCard list={turn.list} />
          ) : (
            <Text variant="quiet">{t("listChat.earlier", { name: turn.list.name })}</Text>
          )}
        </FromApp>
      )}
      <AppBubble mark={mark}>{turn.reply}</AppBubble>
    </>
  );
}

type Chat = ReturnType<typeof useListChat>;
type Message = ReturnType<typeof useMessage>;
type Send = (text: string) => void;

function TapToSay({ texts, onSay }: { texts: readonly string[]; onSay: Send }) {
  return (
    <FromApp>
      <ChatAnswers answers={texts.map((text) => ({ label: text, onPress: () => onSay(text) }))} />
    </FromApp>
  );
}

function Thinking({ changing }: { changing: boolean }) {
  const { t } = useLanguage();
  return (
    <ThinkingBubble
      mark={mark}
      title={t(changing ? "listChat.changing" : "listChat.making")}
      steps={
        changing
          ? [t("listChat.reading"), t("listChat.together")]
          : [t("listChat.items"), t("listChat.look"), t("listChat.together")]
      }
      expected={expectedReply}
    />
  );
}

function Unanswered({ chat, onNameIt }: { chat: Chat; onNameIt: () => void }) {
  const { t, locale } = useLanguage();
  const failed = chat.draft ? "listChat.failed" : "lists.describeFailed";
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
        placeholder={t(chat.draft ? "listChat.orChange" : "listChat.write")}
        locked={chat.reading || chat.creating}
        onChange={message.type}
        onSend={onSend}
        onListen={message.supported ? message.listen : undefined}
      />
    </>
  );
}

export function ListChat({
  wayChoice,
  onNameIt,
  onCreated,
}: {
  wayChoice: ReactNode;
  onNameIt: () => void;
  onCreated: (list: ListDetail) => void;
}) {
  const { t, locale } = useLanguage();
  const { speech } = useIntegrations();
  const chat = useListChat();
  const message = useMessage({
    speech,
    language: locale,
    limit: limits.descriptionLength,
    problemText: (code) => t(`dictation.error.${code}`),
  });
  const afterConsent = useAiConsent();
  const { turns } = chat;
  const allowLeaving = useDiscardChanges(
    !chat.creating && (turns.length > 0 || message.text.trim() !== ""),
  );
  const latest = turns.findLast((turn) => turn.from === "app" && turn.list !== null);

  function send(tapped?: string) {
    void afterConsent(() => {
      const written = message.take();
      chat.send(tapped ?? written);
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
        <ChatFooter
          chat={chat}
          message={message}
          onSend={() => send()}
          onCreated={(list) => {
            allowLeaving();
            onCreated(list);
          }}
        />
      }
    >
      {turns.length === 0 ? (
        <>
          <ReadFromHere />
          {wayChoice}
          <AppBubble mark={mark}>{t("listChat.hello")}</AppBubble>
          <TapToSay
            texts={[
              t("lists.descriptionPlaceholder"),
              t("listChat.example.party"),
              t("listChat.example.costs"),
            ]}
            onSay={send}
          />
        </>
      ) : null}
      {turns.map((turn, index) => (
        <Turn key={index} turn={turn} latest={turn === latest} />
      ))}
      {chat.reading ? <Thinking changing={chat.draft !== undefined} /> : null}
      {chat.readingError ? <Unanswered chat={chat} onNameIt={onNameIt} /> : null}
      {chat.suggestions.length > 0 && !chat.creating ? (
        <TapToSay texts={chat.suggestions} onSay={send} />
      ) : null}
    </ChatScreen>
  );
}
