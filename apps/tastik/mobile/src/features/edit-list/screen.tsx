import { useDeleteList, useDuplicateList, useList, useNewId, useUpdateList } from "@tastik/client";
import {
  listColors,
  listIcons,
  listKinds,
  type ListDetail,
  type ListKind,
} from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import {
  Button,
  Choice,
  ColorPicker,
  FormScreen,
  IconPicker,
  Loading,
  SwitchRow,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { copyName } from "../lists/copy-name.ts";
import { changeProblem, validName } from "../lists/problems.ts";

export function EditListScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <Loading label={t("editList.title")} />;
  return <EditListForm list={list.data} />;
}

function EditListForm({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const updateList = useUpdateList();
  const duplicateList = useDuplicateList();
  const deleteList = useDeleteList();
  const [name, setName] = useState(list.name);
  const [kind, setKind] = useState<ListKind>(list.kind);
  const [icon, setIcon] = useState(list.icon);
  const [color, setColor] = useState(list.color);
  const [hideCheckboxes, setHideCheckboxes] = useState(list.hideCheckboxes);
  const [showTotal, setShowTotal] = useState(list.showTotal);
  const [nameProblem, setNameProblem] = useState<string>();
  const [actionProblem, setActionProblem] = useState<string>();
  const busy = updateList.isPending || duplicateList.isPending || deleteList.isPending;

  function save() {
    const valid = validName(name);
    if (!valid) {
      setNameProblem(t("lists.invalidName"));
      return;
    }
    setNameProblem(undefined);
    setActionProblem(undefined);
    updateList.mutate(
      {
        listId: list.id,
        changes: { name: valid, kind, icon, color, hideCheckboxes, showTotal },
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => setActionProblem(changeProblem(t, error)),
      },
    );
  }

  function copy() {
    duplicateList.mutate(
      { listId: list.id, copy: { id: newId(), name: copyName(t, list.name) } },
      {
        onSuccess: (copied) => router.dismissTo(`/lists/${copied.id}`),
        onError: (error) => setActionProblem(changeProblem(t, error, "app.unexpectedError")),
      },
    );
  }

  function duplicate() {
    if (list.attachments.length === 0) {
      copy();
      return;
    }
    Alert.alert(
      t("lists.duplicateWithFilesTitle", { name: list.name }),
      t("lists.duplicateWithFilesDetail"),
      [
        { text: t("list.cancel"), style: "cancel" },
        { text: t("editList.duplicate"), onPress: copy },
      ],
    );
  }

  function remove() {
    Alert.alert(t("list.deleteTitle", { name: list.name }), t("list.deleteDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () =>
          deleteList.mutate(list.id, {
            onSuccess: () => router.dismissTo("/"),
            onError: (error) => setActionProblem(changeProblem(t, error, "app.unexpectedError")),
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
        error={nameProblem}
      />
      <Text variant="label">{t("try.kinds")}</Text>
      <Choice
        label={t("try.kinds")}
        value={kind}
        onChange={setKind}
        options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
      />
      <Text variant="quiet">
        {kind === list.kind ? t(`lists.kindHint.${kind}`) : t("editList.kindChange")}
      </Text>
      <IconPicker
        label={t("editList.icon")}
        options={listIcons}
        value={icon}
        color={color}
        optionLabel={(value) => t(`listIcon.${value}`)}
        onChange={setIcon}
      />
      <ColorPicker
        label={t("editList.color")}
        options={listColors}
        value={color}
        optionLabel={(value) => t(`listColor.${value}`)}
        onChange={setColor}
      />
      {kind === "kanban" ? null : (
        <SwitchRow
          label={t("editList.hideCheckboxes")}
          value={hideCheckboxes}
          onChange={setHideCheckboxes}
        />
      )}
      <SwitchRow label={t("editList.showTotal")} value={showTotal} onChange={setShowTotal} />
      <Button label={t("list.save")} onPress={save} disabled={busy} />
      {actionProblem ? <Text variant="error">{actionProblem}</Text> : null}
      <Button
        label={t("tags.manage")}
        kind="secondary"
        onPress={() => router.push(`/lists/${list.id}/tags`)}
      />
      <Button
        label={t("editList.duplicate")}
        kind="secondary"
        onPress={duplicate}
        disabled={busy}
      />
      <Button label={t("list.delete")} kind="danger" onPress={remove} disabled={busy} />
    </FormScreen>
  );
}
