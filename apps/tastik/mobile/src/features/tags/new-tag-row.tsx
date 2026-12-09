import type { Tag } from "@tastik/contracts";
import { View } from "react-native";
import { IconButton, Text, TextField, useLanguage } from "../../ui/index.ts";
import { useAddTag } from "./add-tag.ts";

export function NewTagRow({ listId, onAdded }: { listId: string; onAdded?: (tag: Tag) => void }) {
  const { t } = useLanguage();
  const newTag = useAddTag(listId);
  const add = () => newTag.add(onAdded);

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center gap-1.5">
        <View className="flex-1">
          <TextField
            label={t("tags.new")}
            hideLabel
            value={newTag.name}
            onChange={newTag.setName}
            placeholder={t("tags.new")}
            onSubmit={add}
          />
        </View>
        <IconButton
          icon="submit"
          kind="primary"
          label={t("tags.add")}
          disabled={newTag.name.trim() === ""}
          loading={newTag.adding}
          onPress={add}
        />
      </View>
      {newTag.problem === undefined ? null : <Text variant="error">{newTag.problem}</Text>}
    </View>
  );
}
