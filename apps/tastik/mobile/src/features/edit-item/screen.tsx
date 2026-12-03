import { useDeleteItem, useList, useUpdateItem } from "@tastik/client";
import { limits, stages, type Item, type Stage, type UpdateItem } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { Button, Choice, FormScreen, Loading, TextField, useLanguage } from "../../ui/index.ts";
import { parseAmount, parseQuantity, problemMessage, validName } from "../lists/problems.ts";

export function EditItemScreen({ listId, itemId }: { listId: string; itemId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  const item = list.data?.items.find((entry) => entry.id === itemId);
  if (!item) return <Loading label={t("editItem.title")} />;
  return <EditItemForm item={item} />;
}

function EditItemForm({ item }: { item: Item }) {
  const { t } = useLanguage();
  const router = useRouter();
  const updateItem = useUpdateItem();
  const deleteItem = useDeleteItem();
  const [name, setName] = useState(item.name);
  const [count, setCount] = useState(item.kind === "stepper" ? String(item.count) : "");
  const [step, setStep] = useState(item.kind === "stepper" ? String(item.step) : "");
  const [amount, setAmount] = useState(item.kind === "calculator" ? String(item.amount) : "");
  const [stage, setStage] = useState<Stage>(item.kind === "kanban" ? item.stage : "todo");
  const [problem, setProblem] = useState<string>();

  function changes(): UpdateItem | string {
    const valid = validName(name);
    if (!valid) return t("lists.invalidName");
    if (item.kind === "stepper") {
      const nextCount = parseQuantity(count, { min: 0, max: limits.count });
      const nextStep = parseQuantity(step, { min: 0, max: limits.step, aboveZero: true });
      if (nextCount === undefined || nextStep === undefined) return t("error.invalidNumber");
      return { name: valid, count: nextCount, step: nextStep };
    }
    if (item.kind === "calculator") {
      const nextAmount = parseAmount(amount);
      if (nextAmount === undefined) return t("error.invalidNumber");
      return { name: valid, amount: nextAmount };
    }
    if (item.kind === "kanban") return { name: valid, stage };
    return { name: valid };
  }

  function save() {
    const next = changes();
    if (typeof next === "string") {
      setProblem(next);
      return;
    }
    setProblem(undefined);
    updateItem.mutate(
      { listId: item.listId, itemId: item.id, changes: { ...next, version: item.version } },
      { onSuccess: () => router.back(), onError: (error) => setProblem(problemMessage(t, error)) },
    );
  }

  function remove() {
    Alert.alert(t("list.deleteItem", { name: item.name }), undefined, [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () =>
          deleteItem.mutate(
            { listId: item.listId, itemId: item.id },
            {
              onSuccess: () => router.back(),
              onError: (error) => setProblem(problemMessage(t, error)),
            },
          ),
      },
    ]);
  }

  return (
    <FormScreen>
      <TextField
        label={t("editItem.name")}
        value={name}
        onChange={setName}
        onSubmit={save}
        error={problem}
      />
      {item.kind === "stepper" ? (
        <>
          <TextField
            label={t("editItem.count")}
            value={count}
            onChange={setCount}
            keyboard="number"
          />
          <TextField label={t("editItem.step")} value={step} onChange={setStep} keyboard="number" />
        </>
      ) : null}
      {item.kind === "calculator" ? (
        <TextField
          label={t("list.amountField")}
          value={amount}
          onChange={setAmount}
          keyboard="decimal"
        />
      ) : null}
      {item.kind === "kanban" ? (
        <Choice
          label={t("list.itemKind")}
          value={stage}
          onChange={setStage}
          options={stages.map((value) => ({ value, label: t(`try.stage.${value}`) }))}
        />
      ) : null}
      <Button label={t("list.save")} onPress={save} disabled={updateItem.isPending} />
      <Button
        label={t("list.deleteItem", { name: item.name })}
        kind="danger"
        onPress={remove}
        disabled={deleteItem.isPending}
      />
    </FormScreen>
  );
}
