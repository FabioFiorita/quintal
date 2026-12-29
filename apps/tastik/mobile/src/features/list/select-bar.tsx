import { useBulkItems, useDuplicateItem, useNewId } from "@tastik/client";
import type { BulkItems, ListDetail } from "@tastik/contracts";
import { SelectionBar, Text, useLanguage, useAskFirst } from "../../ui/index.ts";

export function SelectBar({
  detail,
  itemIds,
  onDone,
}: {
  detail: ListDetail;
  itemIds: readonly string[];
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const askFirst = useAskFirst();
  const bulkItems = useBulkItems();
  const duplicateItem = useDuplicateItem();
  const newId = useNewId();
  const chosen = [...itemIds];

  function apply(change: BulkItems) {
    bulkItems.mutate({ listId: detail.id, change });
    onDone();
  }

  function copy() {
    for (const itemId of chosen) {
      duplicateItem.mutate({ listId: detail.id, itemId, copy: { id: newId() } });
    }
    onDone();
  }

  function duplicate() {
    if (!detail.attachments.some((attachment) => chosen.includes(attachment.itemId))) {
      copy();
      return;
    }
    askFirst(t("bulk.duplicateWithoutFilesTitle"), t("bulk.duplicateWithoutFilesDetail"), {
      label: t("item.duplicate"),
      onPress: copy,
    });
  }

  function remove() {
    askFirst(t("bulk.deleteTitle"), t("bulk.deleteDetail", { selected: chosen.length }), {
      label: t("list.deleteConfirm"),
      danger: true,
      onPress: () => apply({ action: "delete", itemIds: chosen }),
    });
  }

  if (chosen.length === 0) return <Text variant="quiet">{t("bulk.hint")}</Text>;
  return (
    <SelectionBar
      actions={[
        {
          icon: "complete",
          label: t("bulk.complete"),
          onPress: () => apply({ action: "complete", itemIds: chosen }),
        },
        {
          icon: "reopen",
          label: t("bulk.reopen"),
          onPress: () => apply({ action: "reopen", itemIds: chosen }),
        },
        ...(detail.tags.length > 0
          ? [
              {
                icon: "tag" as const,
                label: t("editItem.tag"),
                menu: [
                  {
                    key: "tags",
                    options: [{ id: null, name: t("tags.none") }, ...detail.tags].map(
                      ({ id, name }) => ({
                        label: name,
                        onPress: () => apply({ action: "tag", itemIds: chosen, tagId: id }),
                      }),
                    ),
                  },
                ],
              },
            ]
          : []),
        { icon: "duplicate", label: t("item.duplicate"), onPress: duplicate },
        { icon: "delete", label: t("item.delete"), onPress: remove },
      ]}
    />
  );
}
