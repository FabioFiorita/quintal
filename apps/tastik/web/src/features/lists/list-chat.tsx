import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { listChatWords, useListChat, type ListChatBubble } from "@tastik/client";
import {
  itemFromDraft,
  limits,
  listMessageSchema,
  newListDefaults,
  type ListDetail,
  type ListDraft,
} from "@tastik/contracts";
import { itemValue, numbers } from "@tastik/i18n";
import { useForm, useSelector } from "@tanstack/react-form";
import type { RefObject } from "react";
import { Button, IconButton, FormProblem } from "@quintal/ui/web";
import { Input } from "@quintal/ui/shadcn/input";
import { useLanguage } from "../../language.tsx";
import {
  AppBubble,
  ChatAnswers,
  Conversation,
  FromApp,
  PersonBubble,
  ThinkingBubble,
} from "../../ui/chat.tsx";
import { SendIcon } from "../../ui/icons.ts";
import { useUnsaved, type SetUnsaved } from "../../ui/hooks/unsaved.ts";
import { ListBadge } from "../../ui/list-badge.tsx";
import { useAiConsent } from "../ai/consent.tsx";
import { useDictationField } from "../dictation/field.tsx";
import { aiFailure, saveFailure } from "../saving.ts";

const expectedReply = 4000;

export function ListChat({
  field,
  setUnsaved,
  onNameIt,
  onCreated,
}: {
  field: RefObject<HTMLInputElement | null>;
  setUnsaved: SetUnsaved;
  onNameIt: () => void;
  onCreated: (list: ListDetail) => void;
}) {
  const { t } = useLanguage();
  const chat = useListChat();
  const consent = useAiConsent();
  const busy = chat.reading || chat.creating;
  const form = useForm({
    defaultValues: { message: "" },
    validators: {
      onSubmit: ({ value }) => (listMessageSchema.safeParse(value).success ? undefined : "empty"),
    },
    onSubmit: ({ value }) => say(value.message),
  });
  const text = useSelector(form.store, (state) => state.values.message);
  useUnsaved(text.trim() !== "" || chat.bubbles.length > 0, setUnsaved);
  const dictation = useDictationField({
    text,
    onText: (heard) =>
      form.setFieldValue("message", cutBetweenCharacters(heard, limits.descriptionLength)),
    onStart: () => field.current?.focus(),
    disabled: busy,
  });
  const problem =
    dictation.problem ?? (chat.creatingError ? t(saveFailure(chat.creatingError)) : undefined);

  function say(message: string) {
    dictation.cancel();
    void consent.afterConsent((permission) => {
      form.reset();
      chat.send(message, permission);
      field.current?.focus();
    });
  }

  return (
    <div className="grid gap-4">
      <Turns chat={chat} onSay={say} onNameIt={onNameIt} />
      <FormProblem message={problem} />
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void form.handleSubmit();
        }}
      >
        <div className="relative min-w-0 flex-1">
          <form.Field name="message">
            {(typed) => (
              <Input
                ref={field}
                name={typed.name}
                value={typed.state.value}
                readOnly={busy}
                maxLength={limits.descriptionLength}
                onChange={(event) => {
                  dictation.dismiss();
                  typed.handleChange(event.currentTarget.value);
                }}
                onBlur={typed.handleBlur}
                aria-label={t("listChat.message")}
                placeholder={dictation.placeholder(listChatWords(t, chat).placeholder)}
                autoComplete="off"
                className={dictation.mic ? "pr-10" : undefined}
              />
            )}
          </form.Field>
          {dictation.mic ? (
            <div className="absolute top-1/2 right-1 -translate-y-1/2">{dictation.mic}</div>
          ) : null}
        </div>
        <IconButton
          type="submit"
          variant="default"
          label={t("listChat.send")}
          aria-disabled={text.trim() === "" || busy}
        >
          <SendIcon aria-hidden="true" />
        </IconButton>
      </form>
      {chat.draft && !chat.reading ? (
        <Button loading={chat.creating} onClick={() => chat.create(onCreated)}>
          {t("listChat.create")}
        </Button>
      ) : null}
      {consent.dialog}
    </div>
  );
}

function DraftCard({ list }: { list: ListDraft }) {
  const { t, locale } = useLanguage();
  return (
    <section aria-label={list.name} className="rounded-xl border bg-card px-3.5 pt-3 pb-1">
      <div className="flex items-center gap-3 pb-2.5">
        <ListBadge glyph={list.icon} tone={newListDefaults.color} />
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{list.name}</p>
          <p className="text-sm text-muted-foreground">{t(`try.kind.${list.kind}`)}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("capture.count", { number: numbers(locale)(list.items.length) })}
        </p>
      </div>
      <ul>
        {list.items.map((draft, index) => (
          <li key={index} className="flex justify-between gap-3 border-t py-2 text-sm">
            <span className="min-w-0 break-words">{draft.name}</span>
            <span className="font-medium tabular-nums">
              {itemValue(locale, itemFromDraft(list.kind, draft))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Bubble({ bubble }: { bubble: ListChatBubble }) {
  const { t } = useLanguage();
  switch (bubble.kind) {
    case "person":
      return <PersonBubble>{bubble.text}</PersonBubble>;
    case "reply":
      return <AppBubble>{bubble.text}</AppBubble>;
    case "draft":
      return (
        <FromApp>
          <DraftCard list={bubble.list} />
        </FromApp>
      );
    case "earlierDraft":
      return (
        <FromApp>
          <p className="text-sm text-muted-foreground">
            {t("listChat.earlier", { name: bubble.name })}
          </p>
        </FromApp>
      );
  }
}

type Chat = ReturnType<typeof useListChat>;

function Turns({
  chat,
  onSay,
  onNameIt,
}: {
  chat: Chat;
  onSay: (text: string) => void;
  onNameIt: () => void;
}) {
  const { t, locale } = useLanguage();
  const { bubbles, draft, readingError } = chat;
  const words = listChatWords(t, chat);
  const toSay = (texts: readonly string[]) =>
    texts.map((label) => ({ label, onClick: () => onSay(label) }));
  const nameIt = { label: t("lists.nameIt"), onClick: onNameIt };
  return (
    <Conversation changes={`${bubbles.length} ${chat.reading} ${chat.creating}`}>
      {bubbles.length === 0 ? (
        <>
          <AppBubble>{t("listChat.hello")}</AppBubble>
          <ChatAnswers answers={toSay(words.examples)} />
        </>
      ) : null}
      {bubbles.map((bubble, index) => (
        <Bubble key={index} bubble={bubble} />
      ))}
      {chat.reading ? <ThinkingBubble {...words.thinking} expected={expectedReply} /> : null}
      {readingError ? (
        <>
          <AppBubble>{aiFailure(t, locale, readingError, words.failed)}</AppBubble>
          <ChatAnswers
            answers={[{ label: t("app.retry"), onClick: chat.retry }, ...(draft ? [] : [nameIt])]}
          />
        </>
      ) : null}
      {chat.suggestions.length > 0 && !chat.creating ? (
        <ChatAnswers answers={toSay(chat.suggestions)} />
      ) : null}
    </Conversation>
  );
}
