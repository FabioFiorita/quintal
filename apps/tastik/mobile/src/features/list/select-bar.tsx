import { useBulkItems, useDuplicateItem, useNewId } from "@tastik/client";
import type { BulkItems, ListDetail } from "@tastik/contracts";
import { View } from "react-native";
import { Menu, Pill, Text, useLanguage, useAskFirst } from "../../ui/index.ts";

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

  return (
    <View className="gap-2.5">
      {chosen.length === 0 ? <Text variant="quiet">{t("bulk.hint")}</Text> : null}
      {chosen.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          <Pill
            label={t("bulk.complete")}
            onPress={() => apply({ action: "complete", itemIds: chosen })}
          />
          <Pill
            label={t("bulk.reopen")}
            onPress={() => apply({ action: "reopen", itemIds: chosen })}
          />
          {detail.tags.length > 0 ? (
            <Menu
              label={t("editItem.tag")}
              title={t("editItem.tag")}
              sections={[
                {
                  key: "tags",
                  options: [{ id: null, name: t("tags.none") }, ...detail.tags].map(
                    ({ id, name }) => ({
                      label: name,
                      onPress: () => apply({ action: "tag", itemIds: chosen, tagId: id }),
                    }),
                  ),
                },
              ]}
            >
              {(open) => <Pill label={t("editItem.tag")} onPress={open} />}
            </Menu>
          ) : null}
          <Pill label={t("item.duplicate")} onPress={duplicate} />
          <Pill label={t("item.delete")} onPress={remove} />
        </View>
      ) : null}
    </View>
  );
}
