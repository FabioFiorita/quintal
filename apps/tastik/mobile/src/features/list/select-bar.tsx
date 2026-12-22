import { useBulkItems, useDuplicateItem, useNewId } from "@tastik/client";
import type { BulkItems, ListDetail } from "@tastik/contracts";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Pill, Sheet, SheetOption, Text, useLanguage } from "../../ui/index.ts";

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
  const bulkItems = useBulkItems();
  const duplicateItem = useDuplicateItem();
  const newId = useNewId();
  const [tagging, setTagging] = useState(false);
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
    Alert.alert(t("bulk.duplicateWithoutFilesTitle"), t("bulk.duplicateWithoutFilesDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      { text: t("item.duplicate"), onPress: copy },
    ]);
  }

  function remove() {
    Alert.alert(t("bulk.deleteTitle"), t("bulk.deleteDetail", { selected: chosen.length }), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () => apply({ action: "delete", itemIds: chosen }),
      },
    ]);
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
            <Pill label={t("editItem.tag")} onPress={() => setTagging(true)} />
          ) : null}
          <Pill label={t("item.duplicate")} onPress={duplicate} />
          <Pill label={t("item.delete")} onPress={remove} />
        </View>
      ) : null}
      <Sheet
        menu
        open={tagging}
        title={t("editItem.tag")}
        closeLabel={t("app.close")}
        onClose={() => setTagging(false)}
      >
        <SheetOption
          label={t("tags.none")}
          onPress={() => {
            setTagging(false);
            apply({ action: "tag", itemIds: chosen, tagId: null });
          }}
        />
        {detail.tags.map((tag) => (
          <SheetOption
            key={tag.id}
            label={tag.name}
            onPress={() => {
              setTagging(false);
              apply({ action: "tag", itemIds: chosen, tagId: tag.id });
            }}
          />
        ))}
      </Sheet>
    </View>
  );
}
