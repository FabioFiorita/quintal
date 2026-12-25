import { useAiChoice } from "@quintal/ai/client";
import {
  typedItems,
  typedText,
  useIsOffline,
  useNewId,
  usePreviewItems,
  worthOrganizing,
} from "@tastik/client";
import { limits, noteAsItem, smartAddSchema, type ListKind, type NewItem } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useNavigation, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Keyboard, Pressable, View, type TextInputInstance } from "react-native";
import { Icon, IconButton, Text, TextField, useLanguage, useWhenReady } from "../../ui/index.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { useAccountAiChoice, useAiConsent } from "../ai/consent.ts";
import { useDictationField } from "../dictation/field.tsx";
import { aiProblemMessage, validName } from "../lists/problems.ts";
import { AddedNote, useAdditions } from "./additions.tsx";
import { saysMoreThanItsText, UnderstoodItems } from "./understood-items.tsx";

interface Draft {
  readonly text: string;
  readonly asOne: boolean;
  readonly organized: readonly NewItem[];
  readonly ownWords?: string;
}

const emptyDraft: Draft = { text: "", asOne: false, organized: [] };

export function AddItem({
  listId,
  listKind,
  tagId,
  hasTags,
  onAdded,
  opened = false,
  onOpened,
}: {
  listId: string;
  listKind: ListKind;
  tagId?: string;
  hasTags: boolean;
  onAdded: (itemId: string) => void;
  opened?: boolean;
  onOpened?: () => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const navigation = useNavigation();
  const offline = useIsOffline();
  const { haptics } = useIntegrations();
  const input = useRef<TextInputInstance>(null);
  const openOnceSaved = useRef<string>(undefined);
  useWhenReady(opened ? listId : undefined, () => {
    input.current?.focus();
    onOpened?.();
  });
  const [draft, setDraft] = useState(emptyDraft);
  const [focused, setFocused] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [note, setNote] = useState<string>();
  const additions = useAdditions<Draft>(listId, (undone) =>
    setDraft((current) => (current.text === "" ? undone : current)),
  );
  const organizer = usePreviewItems(listId);
  const ai = useAiChoice(useAccountAiChoice());
  const afterConsent = useAiConsent();
  const newId = useNewId();
  const dictation = useDictationField({
    text: draft.text,
    onText: write,
    onStart: clearNotes,
    onHeard: (heard) => {
      if (ai?.consented && canOrganize({ ...emptyDraft, text: heard })) organize(heard);
    },
    disabled: organizer.isPending,
  });

  function itemsIn({ text, asOne, organized }: Draft) {
    if (text.trim() === "") return [];
    return asOne ? [noteAsItem(listKind, text)] : typedItems(text, listKind, organized);
  }
  function canOrganize(written: Draft) {
    if (!ai?.enabled || written.asOne || written.ownWords !== undefined) return false;
    const found = itemsIn(written);
    const couldBeTagged = hasTags && tagId === undefined && found.length > 1;
    return couldBeTagged || worthOrganizing(found, listKind);
  }
  const items = itemsIn(draft);
  const opensWhenHeld = items.length === 1 && !offline;
  const ready = items.length > 0 && !dictation.listening;

  function clearNotes() {
    setProblem(undefined);
    setNote(undefined);
    organizer.reset();
  }
  function write(text: string) {
    if (text !== "") openOnceSaved.current = undefined;
    setDraft((current) => ({ ...(text.trim() === "" ? emptyDraft : current), text }));
  }
  function rename(text: string) {
    clearNotes();
    dictation.dismiss();
    write(text);
  }
  function backToOwnWords() {
    clearNotes();
    setDraft((current) => ({ ...emptyDraft, text: current.ownWords ?? current.text }));
  }
  function hideKeyboard() {
    dictation.cancel();
    input.current?.blur();
    Keyboard.dismiss();
  }

  function openDetails(itemId: string) {
    hideKeyboard();
    router.navigate(`/lists/${listId}/items/${itemId}`);
  }

  function add({ opens = false } = {}) {
    if (organizer.isPending || items.length === 0) return;
    const batch = items.slice(0, limits.smartAddItems).map((item) => ({
      ...item,
      id: newId(),
      name: validName(item.name) ?? "",
      tagId: tagId ?? item.tagId,
    }));
    if (batch.some((item) => item.name === "")) {
      setProblem(t("lists.invalidName"));
      return;
    }
    dictation.cancel();
    dictation.dismiss();
    clearNotes();
    const rest = items.slice(limits.smartAddItems);
    setDraft(rest.length === 0 ? emptyDraft : { ...draft, text: textOf(rest) });
    const { id } = batch.at(-1)!;
    openOnceSaved.current = opens ? id : undefined;
    if (opens) hideKeyboard();
    additions.add(batch, draft, () => {
      if (openOnceSaved.current !== id) return;
      openOnceSaved.current = undefined;
      if (navigation.isFocused()) openDetails(id);
    });
    onAdded(id);
  }

  function textOf(written: readonly NewItem[]) {
    return typedText(written, listKind, locale === "pt-BR" ? "," : ".");
  }

  function organize(text: string) {
    const parsed = smartAddSchema.safeParse({ note: text });
    if (!parsed.success) {
      setProblem(t("smartAdd.tooLong", { number: numbers(locale)(limits.smartAddNoteLength) }));
      return;
    }
    hideKeyboard();
    clearNotes();
    void afterConsent((permission) =>
      organizer.mutate(
        { ...parsed.data, permission },
        {
          onSuccess: ({ items: organized, fallback, cut }) => {
            if (fallback) return setNote(t("capture.notOrganized"));
            if (cut) setNote(t("capture.cut", { number: numbers(locale)(limits.smartAddItems) }));
            setDraft((current) =>
              current.text === text
                ? { text: textOf(organized), asOne: false, organized, ownWords: text }
                : current,
            );
          },
        },
      ),
    );
  }

  const trouble =
    problem ??
    (organizer.isError ? aiProblemMessage(t, locale, organizer.error) : dictation.problem);
  const placeholder = {
    simple: t("try.addPlaceholder"),
    stepper: t("capture.placeholder.stepper"),
    calculator: t("capture.placeholder.calculator"),
    kanban: t("try.addPlaceholder"),
    multi: t("try.addPlaceholder"),
  }[listKind];

  return (
    <View className="gap-2.5">
      <AddedNote additions={additions} onDetails={openDetails} />
      <View className="overflow-hidden rounded-2xl border border-input bg-card">
        {ready && !draft.asOne && saysMoreThanItsText(items) ? (
          <UnderstoodItems
            items={items}
            onAsOne={() => setDraft((current) => ({ ...current, asOne: true }))}
          />
        ) : null}
        <View className="flex-row items-end">
          {focused ? (
            <IconButton
              icon="down"
              size="field"
              tone="quiet"
              label={t("capture.hideKeyboard")}
              onPress={hideKeyboard}
            />
          ) : (
            <Pressable
              accessible={false}
              aria-hidden
              onPress={() => input.current?.focus()}
              className="size-12 items-center justify-center"
            >
              <Icon name="plus" size={22} tone="quiet" />
            </Pressable>
          )}
          <View className="flex-1">
            <TextField
              ref={input}
              autoFocus={opened}
              onAccessibilityEscape={hideKeyboard}
              onFocusChange={setFocused}
              label={t("try.addPlaceholder")}
              hideLabel
              value={draft.text}
              onChange={rename}
              lines="note"
              placeholder={dictation.placeholder(placeholder)}
              onSubmit={ready ? () => add() : undefined}
            />
          </View>
          <OrganizeButton
            organized={ready && draft.ownWords !== undefined}
            offered={ready && canOrganize(draft)}
            organizer={organizer}
            onOrganize={() => organize(draft.text)}
            onGoBack={backToOwnWords}
          />
          {ready ? (
            <IconButton
              icon="submit"
              size="inset"
              kind="primary"
              label={
                items.length === 1
                  ? t("try.add")
                  : t("capture.addAll", { number: numbers(locale)(items.length) })
              }
              disabled={organizer.isPending}
              onPress={() => add()}
              onHold={() => {
                if (opensWhenHeld) haptics.tap("step");
              }}
              onHoldEnd={() => add({ opens: opensWhenHeld })}
            />
          ) : (
            <View className="p-1">{dictation.mic}</View>
          )}
        </View>
      </View>
      {trouble ? <Text variant="error">{trouble}</Text> : null}
      {note && !trouble ? <Text variant="quiet">{note}</Text> : null}
    </View>
  );
}

function OrganizeButton({
  organized,
  offered,
  organizer,
  onOrganize,
  onGoBack,
}: {
  organized: boolean;
  offered: boolean;
  organizer: { readonly isPending: boolean };
  onOrganize: () => void;
  onGoBack: () => void;
}) {
  const { t } = useLanguage();
  if (organized)
    return (
      <IconButton
        icon="smartAdd"
        size="inset"
        selected
        label={t("capture.ownWords")}
        onPress={onGoBack}
      />
    );
  if (!offered && !organizer.isPending) return null;
  return (
    <IconButton
      icon="smartAdd"
      size="field"
      tone="brand"
      label={t("capture.organize")}
      loading={organizer.isPending}
      onPress={onOrganize}
    />
  );
}
