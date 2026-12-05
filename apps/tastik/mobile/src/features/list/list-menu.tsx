import { listAsMarkdown, useBulkItems } from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { Sheet, SheetOption, copyText, useLanguage } from "../../ui/index.ts";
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
  const { t, locale } = useLanguage();
  const router = useRouter();
  const bulkItems = useBulkItems();
  const [copied, setCopied] = useState(false);
  function close() {
    setCopied(false);
    onClose();
  }
  function copyMarkdown() {
    const markdown = listAsMarkdown(detail, {
      stages: {
        todo: t("try.stage.todo"),
        doing: t("try.stage.doing"),
        done: t("try.stage.done"),
      },
      tag: t("copyList.tag"),
      total: t("try.total"),
      number: numbers(locale),
    });
    copyText(markdown)
      .then(() => setCopied(true))
      .catch(() => undefined);
  }
  function confirm(action: ListAction) {
    close();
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
    <Sheet open={open} title={t("bulk.menu")} closeLabel={t("app.close")} onClose={close}>
      {detail.items.length > 0 ? (
        <SheetOption
          label={t("bulk.select")}
          onPress={() => {
            close();
            onSelect();
          }}
        />
      ) : null}
      <SheetOption
        label={t(copied ? "copyList.copied" : "copyList.markdown")}
        onPress={copyMarkdown}
      />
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
          close();
          router.push(`/lists/${detail.id}/members`);
        }}
      />
      {detail.role === "owner" ? (
        <SheetOption
          label={t("editList.title")}
          onPress={() => {
            close();
            router.push(`/lists/${detail.id}/edit`);
          }}
        />
      ) : null}
    </Sheet>
  );
}
