import { useIsOffline } from "@tastik/client";
import type { ListKind } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRef, useState } from "react";
import { Keyboard, Pressable, View, type TextInputInstance } from "react-native";
import { Icon, IconButton, Text, TextField, useLanguage, useWhenReady } from "../../ui/index.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { useDictationField } from "../dictation/field.tsx";
import { AddedNote, useAdditions } from "./additions.tsx";
import { useOpenOnceSaved } from "./open-once-saved.ts";
import { saysMoreThanItsText, UnderstoodItems } from "./understood-items.tsx";
import { useWrittenItems, type Draft } from "./written-items.ts";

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
  const offline = useIsOffline();
  const { haptics } = useIntegrations();
  const input = useRef<TextInputInstance>(null);
  useWhenReady(opened ? listId : undefined, () => {
    input.current?.focus();
    onOpened?.();
  });
  const [focused, setFocused] = useState(false);
  const details = useOpenOnceSaved(listId, hideKeyboard);
  const written = useWrittenItems({
    listId,
    listKind,
    tagId,
    hasTags,
    onOrganizing: hideKeyboard,
  });
  const additions = useAdditions<Draft>(listId, written.putBack);
  const dictation = useDictationField({
    text: written.text,
    onText: write,
    onStart: written.clearNotes,
    onHeard: written.organizeHeard,
    disabled: written.organizing,
  });
  const { items } = written;
  const opensWhenHeld = items.length === 1 && !offline;
  const ready = items.length > 0 && !dictation.listening;

  function hideKeyboard() {
    dictation.cancel();
    input.current?.blur();
    Keyboard.dismiss();
  }

  function write(text: string) {
    if (text !== "") details.waitFor(undefined);
    written.write(text);
  }

  function rename(text: string) {
    written.clearNotes();
    dictation.dismiss();
    write(text);
  }

  function add({ opens = false } = {}) {
    dictation.cancel();
    dictation.dismiss();
    const taken = written.take();
    if (!taken) return;
    const { batch, draft, lastId } = taken;
    details.waitFor(opens ? lastId : undefined);
    if (opens) hideKeyboard();
    additions.add(batch, draft, () => details.saved(lastId));
    onAdded(lastId);
  }

  const trouble = written.problem ?? dictation.problem;
  const placeholder =
    listKind === "stepper" || listKind === "calculator"
      ? t(`capture.placeholder.${listKind}`)
      : t("try.addPlaceholder");

  return (
    <View className="gap-2.5">
      <AddedNote additions={additions} onDetails={details.open} />
      <View className="overflow-hidden rounded-2xl border border-input bg-card">
        {ready && !written.asOne && saysMoreThanItsText(items) ? (
          <UnderstoodItems items={items} onAsOne={written.keepAsOne} />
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
              value={written.text}
              onChange={rename}
              lines="note"
              placeholder={dictation.placeholder(placeholder)}
              onSubmit={ready ? () => add() : undefined}
            />
          </View>
          <OrganizeButton written={written} ready={ready} />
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
              disabled={written.organizing}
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
      {written.note && !trouble ? <Text variant="quiet">{written.note}</Text> : null}
    </View>
  );
}

function OrganizeButton({
  written,
  ready,
}: {
  written: ReturnType<typeof useWrittenItems>;
  ready: boolean;
}) {
  const { t } = useLanguage();
  if (ready && written.organized)
    return (
      <IconButton
        icon="smartAdd"
        size="inset"
        selected
        label={t("capture.ownWords")}
        onPress={written.backToOwnWords}
      />
    );
  if (!(ready && written.worthOrganizing) && !written.organizing) return null;
  return (
    <IconButton
      icon="smartAdd"
      size="field"
      tone="brand"
      label={t("capture.organize")}
      loading={written.organizing}
      onPress={written.organize}
    />
  );
}
