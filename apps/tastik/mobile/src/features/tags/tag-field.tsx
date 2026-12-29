import type { Tag } from "@tastik/contracts";
import { useState } from "react";
import { SelectField, useLanguage } from "../../ui/index.ts";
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
  const [adding, setAdding] = useState(false);
  const chosen = tags.find((tag) => tag.id === value);
  const choose = (tagId: string | null) => {
    onChange(tagId);
    setAdding(false);
  };

  return (
    <>
      <SelectField
        label={t("editItem.tag")}
        shown={chosen?.name ?? t("tags.none")}
        sections={[
          {
            key: "tags",
            options: [
              { label: t("tags.none"), selected: !chosen, onPress: () => choose(null) },
              ...tags.map((tag) => ({
                label: tag.name,
                selected: tag.id === chosen?.id,
                onPress: () => choose(tag.id),
              })),
            ],
          },
          { key: "new", options: [{ label: t("tags.new"), onPress: () => setAdding(true) }] },
        ]}
      />
      {adding ? <NewTagRow listId={listId} onAdded={(tag) => choose(tag.id)} /> : null}
    </>
  );
}
