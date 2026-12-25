import { useList } from "@tastik/client";
import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { View } from "react-native";
import { FormScreen, Icon, Row, Rows, Text, useLanguage } from "../../ui/index.ts";
import { ListNotLoaded } from "../lists/list-not-loaded.tsx";
import { NewTagRow } from "./new-tag-row.tsx";
import { TagSheet } from "./tag-sheet.tsx";

export function TagsScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  const [editing, setEditing] = useState<Tag>();
  if (!list.data) return <ListNotLoaded load={list} title={t("tags.title")} />;
  const tags = list.data.tags;

  return (
    <FormScreen>
      <NewTagRow listId={listId} />
      {tags.length === 0 ? (
        <Text variant="quiet">{t("tags.empty")}</Text>
      ) : (
        <Rows>
          {tags.map((tag) => (
            <Row key={tag.id} label={tag.name} onPress={() => setEditing(tag)}>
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
