import { useDeleteList, useList, useUpdateList } from "@tastik/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { Button, FormScreen, Loading, SwitchRow, TextField, useLanguage } from "../../ui/index.ts";
import { problemMessage, validName } from "../lists/problems.ts";

export function EditListScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <Loading label={t("editList.title")} />;
  return (
    <EditListForm
      listId={listId}
      name={list.data.name}
      showTotal={list.data.showTotal}
      totals={list.data.kind === "calculator" || list.data.kind === "multi"}
    />
  );
}

function EditListForm({
  listId,
  totals,
  ...saved
}: {
  listId: string;
  name: string;
  showTotal: boolean;
  totals: boolean;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const updateList = useUpdateList();
  const deleteList = useDeleteList();
  const [name, setName] = useState(saved.name);
  const [showTotal, setShowTotal] = useState(saved.showTotal);
  const [problem, setProblem] = useState<string>();

  function save() {
    const valid = validName(name);
    if (!valid) {
      setProblem(t("lists.invalidName"));
      return;
    }
    updateList.mutate(
      { listId, changes: { name: valid, showTotal } },
      {
        onSuccess: () => router.back(),
        onError: (error) => setProblem(problemMessage(t, error)),
      },
    );
  }

  function remove() {
    Alert.alert(t("list.deleteTitle", { name: saved.name }), t("list.deleteDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () =>
          deleteList.mutate(listId, {
            onSuccess: () => router.dismissTo("/"),
            onError: (error) => setProblem(problemMessage(t, error)),
          }),
      },
    ]);
  }

  return (
    <FormScreen>
      <TextField
        label={t("lists.name")}
        value={name}
        onChange={setName}
        onSubmit={save}
        error={problem}
      />
      {totals ? (
        <SwitchRow label={t("editList.showTotal")} value={showTotal} onChange={setShowTotal} />
      ) : null}
      <Button label={t("list.save")} onPress={save} disabled={updateList.isPending} />
      <Button
        label={t("list.delete")}
        kind="danger"
        onPress={remove}
        disabled={deleteList.isPending}
      />
    </FormScreen>
  );
}
