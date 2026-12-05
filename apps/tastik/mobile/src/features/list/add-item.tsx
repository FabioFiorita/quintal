import { useBulkItems, useCreateItem, useNewId, useSmartAddItems } from "@tastik/client";
import { itemKinds, smartAddSchema, type ItemKind, type ListKind } from "@tastik/contracts";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, Choice, IconButton, Text, TextField, useLanguage } from "../../ui/index.ts";
import { aiProblemMessage, parseAmount, problemMessage, validName } from "../lists/problems.ts";

export function AddItem({
  listId,
  listKind,
  tagId,
}: {
  listId: string;
  listKind: ListKind;
  tagId?: string;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { speech } = useIntegrations();
  const createItem = useCreateItem();
  const smartAdd = useSmartAddItems();
  const tagging = useBulkItems();
  const dictation = useDictation(speech, locale);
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

  function add() {
    if (smartAdd.isPending) return;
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
    createItem.mutate({
      listId,
      item: {
        id: newId(),
        name: valid,
        kind: itemKind,
        ...(tagId === undefined ? {} : { tagId }),
        ...(value === undefined ? {} : { amount: value }),
      },
    });
  }

  function addSmartly() {
    const parsed = smartAddSchema.safeParse({ note: name });
    if (!parsed.success || smartAdd.isPending) return;
    dictation.cancel();
    setProblem(undefined);
    smartAdd.mutate(
      { listId, note: parsed.data.note },
      {
        onSuccess: ({ items }) => {
          setName("");
          if (tagId === undefined || items.length === 0) return;
          tagging.mutate({
            listId,
            change: { action: "tag", itemIds: items.map((item) => item.id), tagId },
          });
        },
      },
    );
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

  const note = smartAdd.isError
    ? aiProblemMessage(t, locale, smartAdd.error)
    : tagging.isError
      ? problemMessage(t, tagging.error, "lists.saveFailure")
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
      <View className="flex-row items-start gap-2">
        <View className="flex-1">
          <TextField
            label={t("try.addPlaceholder")}
            hideLabel
            value={name}
            onChange={rename}
            placeholder={t(dictation.listening ? "dictation.listening" : "try.addPlaceholder")}
            onSubmit={add}
            error={problem}
          />
        </View>
        {itemKind === "calculator" ? (
          <View className="w-24">
            <TextField
              label={t("list.amountField")}
              hideLabel
              value={amount}
              onChange={setAmount}
              placeholder={t("list.amountField")}
              keyboard="decimal"
              onSubmit={add}
            />
          </View>
        ) : null}
        <Button label={t("try.add")} onPress={add} disabled={smartAdd.isPending} />
      </View>
      <View className="-mt-1 flex-row gap-1">
        {dictation.supported ? (
          <IconButton
            icon={dictation.listening ? "stop" : "mic"}
            label={t(dictation.listening ? "dictation.stop" : "dictation.start")}
            selected={dictation.listening}
            disabled={smartAdd.isPending}
            onPress={dictate}
          />
        ) : null}
        <IconButton
          icon="smartAdd"
          label={t("smartAdd.action")}
          disabled={smartAdd.isPending}
          onPress={addSmartly}
        />
        <IconButton
          icon="details"
          label={t("editItem.newTitle")}
          onPress={() => {
            router.push({
              pathname: "/lists/[listId]/new-item",
              params: { listId, name, ...(tagId === undefined ? {} : { tagId }) },
            });
            setName("");
          }}
        />
      </View>
      {note === undefined ? null : <Text variant="error">{note}</Text>}
    </View>
  );
}
