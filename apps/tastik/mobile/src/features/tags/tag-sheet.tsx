import { useDeleteTag, useRenameTag } from "@tastik/client";
import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Button, Sheet, TextField, useLanguage } from "../../ui/index.ts";
import { changeProblem, validName } from "../lists/problems.ts";

export function TagSheet({
  listId,
  tag,
  onClose,
}: {
  listId: string;
  tag: Tag;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const renameTag = useRenameTag();
  const deleteTag = useDeleteTag();
  const [name, setName] = useState(tag.name);
  const [problem, setProblem] = useState<string>();

  function save() {
    const valid = validName(name);
    if (!valid) {
      setProblem(t("lists.invalidName"));
      return;
    }
    renameTag.mutate(
      { listId, tagId: tag.id, name: valid },
      {
        onSuccess: onClose,
        onError: (error) => setProblem(changeProblem(t, error)),
      },
    );
  }

  function remove() {
    Alert.alert(t("tags.deleteTitle", { name: tag.name }), t("tags.deleteMessage"), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () =>
          deleteTag.mutate(
            { listId, tagId: tag.id },
            {
              onSuccess: onClose,
              onError: (error) => setProblem(changeProblem(t, error)),
            },
          ),
      },
    ]);
  }

  return (
    <Sheet open title={t("tags.rename")} closeLabel={t("app.close")} onClose={onClose}>
      <View className="gap-3 px-2">
        <TextField
          label={t("tags.name")}
          value={name}
          onChange={(value) => {
            setProblem(undefined);
            setName(value);
          }}
          onSubmit={save}
          error={problem}
        />
        <Button
          label={t("list.save")}
          onPress={save}
          disabled={deleteTag.isPending}
          loading={renameTag.isPending}
        />
        <Button
          label={t("tags.delete")}
          kind="danger"
          onPress={remove}
          disabled={renameTag.isPending}
          loading={deleteTag.isPending}
        />
      </View>
    </Sheet>
  );
}
