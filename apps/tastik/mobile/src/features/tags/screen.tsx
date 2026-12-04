import { useDeleteTag, useList, useRenameTag } from "@tastik/client";
import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { Alert, View } from "react-native";
import {
  Button,
  FormScreen,
  Icon,
  Loading,
  Row,
  Rows,
  Sheet,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage, validName } from "../lists/problems.ts";
import { useAddTag } from "./add-tag.ts";

export function TagsScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  const newTag = useAddTag(listId);
  const [editing, setEditing] = useState<Tag>();
  if (!list.data) return <Loading label={t("tags.title")} />;
  const tags = list.data.tags;

  return (
    <FormScreen>
      <TextField
        label={t("tags.new")}
        value={newTag.name}
        onChange={newTag.setName}
        onSubmit={() => newTag.add()}
        error={newTag.problem}
      />
      <Button label={t("tags.add")} onPress={() => newTag.add()} disabled={newTag.adding} />
      {tags.length === 0 ? (
        <Text variant="quiet">{t("tags.empty")}</Text>
      ) : (
        <Rows>
          {tags.map((tag, index) => (
            <Row
              key={tag.id}
              last={index === tags.length - 1}
              label={tag.name}
              onPress={() => setEditing(tag)}
            >
              <View className="flex-1 py-2 pl-1">
                <Text lines={1}>{tag.name}</Text>
              </View>
              <Icon name="next" size={18} tone="quiet" />
            </Row>
          ))}
        </Rows>
      )}
      {editing ? (
        <TagSheet
          key={editing.id}
          listId={listId}
          tag={editing}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </FormScreen>
  );
}

function TagSheet({ listId, tag, onClose }: { listId: string; tag: Tag; onClose: () => void }) {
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
        onError: (error) => setProblem(problemMessage(t, error, "lists.saveFailure")),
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
              onError: (error) => setProblem(problemMessage(t, error, "lists.saveFailure")),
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
        <Button label={t("list.save")} onPress={save} disabled={renameTag.isPending} />
        <Button
          label={t("tags.delete")}
          kind="danger"
          onPress={remove}
          disabled={deleteTag.isPending}
        />
      </View>
    </Sheet>
  );
}
