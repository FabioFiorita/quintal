import { useBulkItems, useCreateItem, useNewId, useSmartAddItems } from "@tastik/client";
import { itemKinds, limits, smartAddSchema, type ItemKind, type ListKind } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Choice, IconButton, Text, TextField, useLanguage } from "../../ui/index.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.ts";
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
  const { speech } = useIntegrations();
  const createItem = useCreateItem();
  const smartAdd = useSmartAddItems();
  const tagging = useBulkItems();
  const dictation = useDictation(speech, locale);
  const aiFeatures = useAiFeatures();
  const afterConsent = useAiConsent();
  const smart = aiFeatures && smartChosen;
  const newId = useNewId();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<ItemKind>("simple");
  const [problem, setProblem] = useState<string>();
  const itemKind: ItemKind = listKind === "multi" ? kind : listKind;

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

  function dictate() {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    const typed = name.trim();
    setProblem(undefined);
    smartAdd.reset();
    dictation.start((heard) => setName(typed === "" ? heard : `${typed} ${heard}`));
  }

  const note = problem
    ? problem
    : smartAdd.isError
      ? aiProblemMessage(t, locale, smartAdd.error)
      : tagging.isError
        ? changeProblem(t, tagging.error)
        : dictation.problem
          ? t(`dictation.error.${dictation.problem}`)
          : undefined;

  return (
    <View className="gap-2.5">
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
          onSubmit={submit}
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
            placeholder={t(
              dictation.listening
                ? "dictation.listening"
                : smart
                  ? "smartAdd.placeholder"
                  : "try.addPlaceholder",
            )}
            onSubmit={submit}
            trailing={
              dictation.supported ? (
                <IconButton
                  icon={dictation.listening ? "stop" : "mic"}
                  label={t(dictation.listening ? "dictation.stop" : "dictation.start")}
                  tone="quiet"
                  selected={dictation.listening}
                  disabled={smartAdd.isPending}
                  onPress={dictate}
                />
              ) : undefined
            }
          />
        </View>
        <IconButton icon="details" label={t("editItem.newTitle")} onPress={openDetails} />
        <IconButton
          icon="submit"
          kind="primary"
          label={t("try.add")}
          disabled={name.trim() === "" || smartAdd.isPending}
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
