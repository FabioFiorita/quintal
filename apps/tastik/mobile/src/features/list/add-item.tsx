import { useBulkItems, useQuickAdd, useNewId, useSmartAddItems } from "@tastik/client";
import { itemKinds, limits, smartAddSchema, type ItemKind, type ListKind } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Choice, IconButton, Text, TextField, useLanguage } from "../../ui/index.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.ts";
import { useDictationField } from "../dictation/field.tsx";
import { aiProblemMessage, changeProblem, parseAmount, validName } from "../lists/problems.ts";

export function AddItem({
  listId,
  listKind,
  tagId,
  smart: smartChosen,
  onSmartChange,
  onAdded,
}: {
  listId: string;
  listKind: ListKind;
  tagId?: string;
  smart: boolean;
  onSmartChange: (smart: boolean) => void;
  onAdded: (itemId: string) => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const createItem = useQuickAdd(listId);
  const smartAdd = useSmartAddItems();
  const tagging = useBulkItems();
  const aiFeatures = useAiFeatures();
  const afterConsent = useAiConsent();
  const smart = aiFeatures && smartChosen;
  const newId = useNewId();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<ItemKind>("simple");
  const [problem, setProblem] = useState<string>();
  const itemKind: ItemKind = listKind === "multi" ? kind : listKind;
  const dictation = useDictationField({
    text: name,
    onText: setName,
    onStart: () => {
      setProblem(undefined);
      smartAdd.reset();
    },
    disabled: smartAdd.isPending,
  });

  function rename(next: string) {
    setName(next);
    dictation.dismiss();
    if (smartAdd.isError) smartAdd.reset();
  }

  function submit() {
    if (smartAdd.isPending) return;
    if (smart) addSmartly();
    else add();
  }

  function add() {
    const valid = validName(name);
    if (!valid) {
      setProblem(name.trim() ? t("lists.invalidName") : undefined);
      return;
    }
    const value = itemKind === "calculator" ? parseAmount(amount || "0") : undefined;
    if (itemKind === "calculator" && value === undefined) {
      setProblem(t("error.invalidNumber"));
      return;
    }
    dictation.cancel();
    dictation.dismiss();
    setProblem(undefined);
    setName("");
    setAmount("");
    const id = newId();
    createItem.mutate({
      listId,
      item: {
        id,
        name: valid,
        kind: itemKind,
        ...(tagId === undefined ? {} : { tagId }),
        ...(value === undefined ? {} : { amount: value }),
      },
    });
    onAdded(id);
  }

  function addSmartly() {
    const parsed = smartAddSchema.safeParse({ note: name });
    if (!parsed.success) {
      if (parsed.error.issues.some((issue) => issue.code === "too_big")) {
        setProblem(t("smartAdd.tooLong", { number: numbers(locale)(limits.smartAddNoteLength) }));
      }
      return;
    }
    dictation.cancel();
    setProblem(undefined);
    void afterConsent(() => sendToSmartAdd(parsed.data.note));
  }

  function sendToSmartAdd(note: string) {
    smartAdd.mutate(
      { listId, note },
      {
        onSuccess: ({ items }) => {
          setName("");
          const last = items.at(-1);
          if (last) onAdded(last.id);
          if (tagId === undefined || items.length === 0) return;
          tagging.mutate({
            listId,
            change: { action: "tag", itemIds: items.map((item) => item.id), tagId },
          });
        },
      },
    );
  }

  function toggleSmartAdd() {
    onSmartChange(!smart);
    setProblem(undefined);
    smartAdd.reset();
  }

  function openDetails() {
    dictation.cancel();
    router.navigate({
      pathname: "/lists/[listId]/new-item",
      params: { listId, name, ...(tagId === undefined ? {} : { tagId }) },
    });
    setName("");
  }

  const note = problem
    ? problem
    : smartAdd.isError
      ? aiProblemMessage(t, locale, smartAdd.error)
      : tagging.isError
        ? changeProblem(t, tagging.error)
        : dictation.problem;

  return (
    <View className="gap-2.5">
      {createItem.failed ? (
        <View className="gap-1">
          <Text lines={1}>{createItem.failed.variables.item.name}</Text>
          <Text variant="error">{changeProblem(t, createItem.failed.error)}</Text>
          <View className="flex-row gap-2">
            <Button size="compact" label={t("app.retry")} onPress={createItem.retry} />
            <Button
              kind="secondary"
              size="compact"
              label={t("app.close")}
              onPress={createItem.dismiss}
            />
          </View>
        </View>
      ) : null}
      {listKind === "multi" ? (
        <Choice
          label={t("list.itemKind")}
          fill
          value={kind}
          onChange={setKind}
          options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
        />
      ) : null}
      {itemKind === "calculator" && !smart ? (
        <TextField
          label={t("list.amountField")}
          hideLabel
          value={amount}
          onChange={setAmount}
          placeholder={t("list.amountField")}
          keyboard="decimal"
          onSubmit={name.trim() ? submit : undefined}
        />
      ) : null}
      <View className="flex-row items-center gap-1.5">
        {aiFeatures ? (
          <IconButton
            icon="smartAdd"
            label={t("smartAdd.action")}
            selected={smart}
            disabled={smartAdd.isPending}
            onPress={toggleSmartAdd}
          />
        ) : null}
        <View className="flex-1">
          <TextField
            label={t("try.addPlaceholder")}
            hideLabel
            value={name}
            onChange={rename}
            placeholder={dictation.placeholder(
              t(smart ? "smartAdd.placeholder" : "try.addPlaceholder"),
            )}
            onSubmit={name.trim() ? submit : undefined}
            trailing={dictation.mic}
          />
        </View>
        <IconButton icon="details" label={t("editItem.newTitle")} onPress={openDetails} />
        <IconButton
          icon="submit"
          kind="primary"
          label={t("try.add")}
          disabled={name.trim() === ""}
          loading={smartAdd.isPending}
          onPress={submit}
        />
      </View>
      {note !== undefined ? (
        <Text variant="error">{note}</Text>
      ) : smartAdd.data?.cut ? (
        <Text variant="quiet">
          {t("smartAdd.cut", { number: numbers(locale)(limits.smartAddItems) })}
        </Text>
      ) : null}
    </View>
  );
}
