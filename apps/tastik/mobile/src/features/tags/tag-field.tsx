import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { View } from "react-native";
import { Pill, Sheet, SheetOption, Text, useLanguage } from "../../ui/index.ts";
import { NewTagRow } from "./new-tag-row.tsx";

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
        <View className="px-2 pt-2">
          <NewTagRow listId={listId} onAdded={(tag) => choose(tag.id)} />
        </View>
      </Sheet>
    </>
  );
}
