import { useIsOffline, useNewId } from "@capshug/client";
import { limits } from "@capshug/contracts";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  AppBubble,
  Button,
  CapsuleHeart,
  ChatScreen,
  FromApp,
  ListeningScreen,
  MessageField,
  OfflineNote,
  PersonBubble,
  Text,
  ThinkingBubble,
  useClock,
  useLanguage,
  type ChatAction,
} from "../../ui/index.ts";
import { formatAmount } from "../medicines/amounts.ts";
import { listText, weekdayText } from "../medicines/wording.ts";
import { QuestionAnswers } from "./chat-answers.tsx";
import { AddedCard, MedicineCards } from "./chat-card.tsx";
import { typedNumber, withAmount, withStock, withTimes, withWeekdays } from "./chat.ts";
import { useAddMedicineFlow } from "./flow.tsx";
import { useAiNotice } from "./notice.ts";
import { speechProblem } from "./problems.ts";
import { useChat, type ChatEntry } from "./use-chat.ts";

const mark = <CapsuleHeart width={30} />;

function Welcome() {
  const { t } = useLanguage();
  return (
    <>
      <AppBubble mark={mark}>{t("medicineChat.hello")}</AppBubble>
      <AppBubble>
        <Text fill>{t("medicineChat.helloDetail")}</Text>
        <Text variant="amount" fill>
          {t("aiAdd.sentenceExample")}
        </Text>
      </AppBubble>
      <FromApp>
        <Text variant="quiet">{t("medicineChat.helloMany")}</Text>
      </FromApp>
    </>
  );
}

function Entry({ entry, first }: { entry: ChatEntry; first: boolean }) {
  switch (entry.from) {
    case "person":
      return <PersonBubble>{entry.text}</PersonBubble>;
    case "app":
      return <AppBubble mark={first ? mark : undefined}>{entry.text}</AppBubble>;
    case "added":
      return <AddedCard medicine={entry.medicine} />;
  }
}

function useMessage() {
  const { locale } = useLanguage();
  const { speech } = useIntegrations();
  const dictation = useDictation(speech, locale);
  const [text, setText] = useState("");
  const [spoken, setSpoken] = useState(false);
  const unsent = useRef("");

  function write(next: string) {
    unsent.current = next.slice(0, limits.draftTextLength);
    setText(unsent.current);
  }

  function type(typed: string) {
    dictation.dismiss();
    write(typed);
    if (typed.trim() === "") setSpoken(false);
  }

  function listen() {
    const before = text.trim();
    dictation.start((heard) => {
      write([before, heard].filter(Boolean).join(" "));
      setSpoken(true);
    });
  }

  return {
    text,
    via: spoken ? ("voice" as const) : ("text" as const),
    type,
    listen,
    dictation,
    take: () => {
      const taken = unsent.current.trim();
      write("");
      setSpoken(false);
      return taken;
    },
  };
}

export function DescribeScreen() {
  const { t, locale } = useLanguage();
  const offline = useIsOffline();
  const router = useRouter();
  const clock = useClock();
  const newId = useNewId();
  const { close } = useAddMedicineFlow();
  const afterNotice = useAiNotice();
  const chat = useChat();
  const message = useMessage();
  const [picked, setPicked] = useState<string[]>([]);
  const input = useRef<TextInputInstance>(null);
  const { question, asked, medicines, entries } = chat;
  const { dictation } = message;
  const written = message.text.trim();
  const added = entries.some(({ from }) => from === "added");
  const byHand = {
    label: t("aiAdd.addManually"),
    onPress: () => router.navigate("/medicines/add/manual"),
  };

  const retry = { label: t("app.retry"), onPress: chat.retry };

  function send() {
    const number = typedNumber(question, written);
    if (number !== null) {
      if (message.take() === "") return;
      chat.answer(formatAmount(number, locale), (medicine) =>
        question?.about === "stock"
          ? withStock(medicine, number, locale)
          : withAmount(medicine, number, locale),
      );
      return;
    }
    void afterNotice(() => {
      const sending = message.take();
      if (sending === "") return;
      setPicked([]);
      chat.send(sending, message.via);
    });
  }

  function pickedAction(): ChatAction | null {
    if (question?.about !== "times" && question?.about !== "weekdays") return null;
    const days = question.about === "weekdays";
    const answer = listText(
      t,
      picked.map((one) => (days ? weekdayText(locale, Number(one)) : clock.writeTime(one))),
    );
    if (picked.length === 0) {
      return {
        label: days ? t("medicineChat.chooseDays") : t("medicineChat.chooseTimes"),
        disabled: true,
        onPress: () => {},
      };
    }
    return {
      label: t("medicineChat.use", { answer }),
      onPress: () => {
        setPicked([]);
        chat.answer(answer, (medicine) =>
          days ? withWeekdays(medicine, picked.map(Number)) : withTimes(medicine, picked, newId),
        );
      },
    };
  }

  function mainAction(): ChatAction | null {
    if (dictation.listening) {
      return { label: t("aiAdd.stopListening"), icon: "stop", onPress: () => dictation.stop() };
    }
    if (chat.reading || written !== "") return null;
    if (chat.problem && medicines.length === 0) return retry;
    if (asked !== undefined) {
      if (chat.limited && picked.length === 0 && question?.about !== "stock") {
        return { label: t("medicines.edit"), onPress: () => chat.edit(asked) };
      }
      return pickedAction();
    }
    if (medicines.length > 0) {
      return {
        label:
          medicines.length === 1
            ? t("aiAdd.confirm")
            : t("medicineChat.confirmMany", { number: medicines.length }),
        loading: chat.saving,
        onPress: () => void chat.confirm(),
      };
    }
    if (added) return { label: t("medicineChat.done"), onPress: close };
    if (chat.limited) return byHand;
    return entries.length === 0 && dictation.supported
      ? { label: t("aiAdd.speak"), icon: "mic", onPress: message.listen }
      : null;
  }

  function placeholder() {
    if (asked !== undefined) return t("medicineChat.orWrite");
    if (medicines.length > 0) return t("medicineChat.orChange");
    if (added) return t("medicineChat.another");
    return entries.length === 0 && dictation.supported
      ? t("medicineChat.orWrite")
      : t("medicineChat.write");
  }

  const action = mainAction();
  const starts = action?.icon === "mic";
  const problem = chat.saveProblem ?? (dictation.problem && speechProblem(t, dictation.problem));
  const pinned = (
    <>
      {problem ? <Text variant="error">{problem}</Text> : null}
      {action ? <Button key={action.label} {...action} /> : null}
    </>
  );

  if (dictation.listening) {
    return <ListeningScreen title={t("aiAdd.listening")} heard={message.text} footer={pinned} />;
  }

  return (
    <ChatScreen
      footer={
        <>
          {pinned}
          {chat.limited ? null : (
            <MessageField
              ref={input}
              labels={{
                message: t("medicineChat.message"),
                send: t("medicineChat.send"),
                speak: t("aiAdd.speak"),
              }}
              text={message.text}
              placeholder={placeholder()}
              locked={chat.reading || chat.saving}
              onChange={message.type}
              onSend={send}
              onListen={dictation.supported && !starts ? message.listen : undefined}
            />
          )}
        </>
      }
    >
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      {entries.length === 0 ? <Welcome /> : null}
      {entries.map((entry, index) => (
        <Entry key={index} entry={entry} first={entries[index - 1]?.from !== "app"} />
      ))}
      {chat.reading ? (
        <ThinkingBubble
          mark={mark}
          title={t("medicineChat.reading")}
          steps={[t("aiAdd.readingName"), t("aiAdd.readingTimes"), t("aiAdd.readingCatalog")]}
          expected={4000}
        />
      ) : null}
      {chat.problem ? (
        <>
          <AppBubble mark={mark}>{chat.problem.message}</AppBubble>
          <FromApp>
            <Button kind="secondary" {...(medicines.length === 0 ? byHand : retry)} />
          </FromApp>
        </>
      ) : null}
      {chat.reading ? null : asked !== undefined && question !== undefined ? (
        <FromApp>
          <QuestionAnswers
            question={question}
            medicine={asked}
            picked={picked}
            onPick={setPicked}
            onAnswer={(text, change) => {
              setPicked([]);
              chat.answer(text, change);
            }}
            onType={chat.limited ? undefined : () => input.current?.focus()}
          />
        </FromApp>
      ) : (
        <MedicineCards
          medicines={medicines}
          locked={chat.saving}
          onEdit={chat.edit}
          onRemove={chat.remove}
        />
      )}
    </ChatScreen>
  );
}
