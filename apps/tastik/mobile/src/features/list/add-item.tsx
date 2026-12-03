import { useCreateItem, useNewId } from "@tastik/client";
import { itemKinds, type ItemKind, type ListKind } from "@tastik/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Choice, IconButton, TextField, useLanguage } from "../../ui/index.ts";
import { parseAmount, problemMessage, validName } from "../lists/problems.ts";

export function AddItem({
  listId,
  listKind,
  tagId,
}: {
  listId: string;
  listKind: ListKind;
  tagId?: string;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const createItem = useCreateItem();
  const newId = useNewId();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<ItemKind>("simple");
  const [problem, setProblem] = useState<string>();
  const itemKind: ItemKind = listKind === "multi" ? kind : listKind;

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
    setProblem(undefined);
    createItem.mutate(
      {
        listId,
        item: {
          id: newId(),
          name: valid,
          kind: itemKind,
          ...(tagId === undefined ? {} : { tagId }),
          ...(value === undefined ? {} : { amount: value }),
        },
      },
      {
        onSuccess: () => {
          setName("");
          setAmount("");
        },
        onError: (error) => setProblem(problemMessage(t, error, "lists.saveFailure")),
      },
    );
  }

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
            onChange={setName}
            placeholder={t("try.addPlaceholder")}
            onSubmit={add}
            error={problem}
          />
        </View>
        {itemKind === "calculator" ? (
          <View className="w-28">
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
        <Button label={t("try.add")} onPress={add} disabled={createItem.isPending} />
      </View>
    </View>
  );
}
