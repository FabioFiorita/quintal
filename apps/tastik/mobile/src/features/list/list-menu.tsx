import { useBulkItems } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { Alert } from "react-native";
import { Sheet, SheetOption, useLanguage } from "../../ui/index.ts";
import { listActionChanges, listActions, type ListAction } from "./list-actions.ts";

export function ListMenu({
  detail,
  open,
  onClose,
  onSelect,
}: {
  detail: ListDetail;
  open: boolean;
  onClose: () => void;
  onSelect: () => void;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const bulkItems = useBulkItems();
  function confirm(action: ListAction) {
    onClose();
    Alert.alert(t(`bulk.${action}Title`, { name: detail.name }), t(`bulk.${action}Detail`), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t(`bulk.${action}`),
        style: action === "deleteCompleted" ? "destructive" : "default",
        onPress: () => bulkItems.mutate({ listId: detail.id, change: listActionChanges[action] }),
      },
    ]);
  }

  return (
    <Sheet open={open} title={t("bulk.menu")} closeLabel={t("app.close")} onClose={onClose}>
      {detail.items.length > 0 ? (
        <SheetOption
          label={t("bulk.select")}
          onPress={() => {
            onClose();
            onSelect();
          }}
        />
      ) : null}
      {listActions(detail.items).map((action) => (
        <SheetOption
          key={action}
          label={t(`bulk.${action}`)}
          danger={action === "deleteCompleted"}
          onPress={() => confirm(action)}
        />
      ))}
      <SheetOption
        label={t(detail.role === "owner" ? "sharing.share" : "sharing.members")}
        onPress={() => {
          onClose();
          router.push(`/lists/${detail.id}/members`);
        }}
      />
      {detail.role === "owner" ? (
        <SheetOption
          label={t("editList.title")}
          onPress={() => {
            onClose();
            router.push(`/lists/${detail.id}/edit`);
          }}
        />
      ) : null}
    </Sheet>
  );
}
