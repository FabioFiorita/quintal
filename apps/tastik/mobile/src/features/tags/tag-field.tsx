import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { View } from "react-native";
import {
  Button,
  Pill,
  Sheet,
  SheetHeading,
  SheetOption,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { useAddTag } from "./add-tag.ts";

export function TagField({
  listId,
  tags,
  value,
  onChange,
}: {
  listId: string;
  tags: readonly Tag[];
  value: string | null;
  onChange: (tagId: string | null) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const newTag = useAddTag(listId);
  const chosen = tags.find((tag) => tag.id === value);
  const label = chosen?.name ?? t("tags.none");
  const choose = (tagId: string | null) => {
    onChange(tagId);
    setOpen(false);
  };

  return (
    <>
      <Text variant="label">{t("editItem.tag")}</Text>
      <View className="flex-row">
        <Pill
          label={label}
          accessibilityLabel={`${t("editItem.tag")}: ${label}`}
          onPress={() => setOpen(true)}
        />
      </View>
      <Sheet
        open={open}
        title={t("editItem.tag")}
        closeLabel={t("app.close")}
        onClose={() => setOpen(false)}
      >
        <SheetOption label={t("tags.none")} selected={!chosen} onPress={() => choose(null)} />
        {tags.map((tag) => (
          <SheetOption
            key={tag.id}
            label={tag.name}
            selected={tag.id === chosen?.id}
            onPress={() => choose(tag.id)}
          />
        ))}
        <SheetHeading>{t("tags.new")}</SheetHeading>
        <View className="gap-2 px-2">
          <TextField
            label={t("tags.new")}
            hideLabel
            value={newTag.name}
            onChange={newTag.setName}
            placeholder={t("tags.new")}
            onSubmit={() => newTag.add((tag) => choose(tag.id))}
            error={newTag.problem}
          />
          <Button
            label={t("tags.add")}
            kind="secondary"
            onPress={() => newTag.add((tag) => choose(tag.id))}
            disabled={newTag.adding}
          />
        </View>
      </Sheet>
    </>
  );
}
