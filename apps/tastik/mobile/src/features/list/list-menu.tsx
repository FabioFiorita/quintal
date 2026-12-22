import {
  listAsMarkdown,
  useBulkItems,
  useDeleteList,
  useDuplicateList,
  useNewId,
} from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { itemPrices, numbers } from "@tastik/i18n";
import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Sheet, SheetOption, copyText, useLanguage } from "../../ui/index.ts";
import { copyName } from "../lists/copy-name.ts";
import { useLeaveScreenOf, useOpenList } from "../lists/open-list.ts";
import { changeProblem } from "../lists/problems.ts";
import { listActionChanges, listActions, type ListAction } from "./list-actions.ts";

export function ListMenu({
  detail,
  open,
  onClose,
  onSelect,
  onProblem,
  onDeleting,
}: {
  detail: ListDetail;
  open: boolean;
  onClose: () => void;
  onSelect: () => void;
  onProblem: (problem: string | undefined) => void;
  onDeleting: (deleting: boolean) => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const openList = useOpenList();
  const leaveScreen = useLeaveScreenOf(detail.id);
  const bulkItems = useBulkItems();
  const duplicateList = useDuplicateList();
  const deleteList = useDeleteList();
  const newId = useNewId();
  const [copied, setCopied] = useState(false);
  const owner = detail.role === "owner";
  const actions = listActions(detail.items);
  function close() {
    setCopied(false);
    onClose();
  }
  function goTo(path: Href) {
    close();
    router.navigate(path);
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
      price: itemPrices(locale),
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
  async function copy() {
    onProblem(undefined);
    const copied = await duplicateList
      .mutateAsync({ listId: detail.id, copy: { id: newId(), name: copyName(t, detail.name) } })
      .catch((error: unknown) => onProblem(changeProblem(t, error, "app.unexpectedError")));
    if (copied) openList(copied.id);
  }
  function duplicate() {
    close();
    if (detail.attachments.length === 0) {
      void copy();
      return;
    }
    Alert.alert(
      t("lists.duplicateWithFilesTitle", { name: detail.name }),
      t("lists.duplicateWithFilesDetail"),
      [
        { text: t("list.cancel"), style: "cancel" },
        { text: t("editList.duplicate"), onPress: () => void copy() },
      ],
    );
  }
  async function remove() {
    onProblem(undefined);
    onDeleting(true);
    const deleted = await deleteList.mutateAsync(detail.id).then(
      () => true,
      (error: unknown) => {
        onDeleting(false);
        onProblem(changeProblem(t, error, "app.unexpectedError"));
        return false;
      },
    );
    if (deleted) leaveScreen();
  }
  function askToDelete() {
    close();
    Alert.alert(t("list.deleteTitle", { name: detail.name }), t("list.deleteDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      { text: t("list.deleteConfirm"), style: "destructive", onPress: () => void remove() },
    ]);
  }

  return (
    <Sheet menu open={open} title={t("bulk.menu")} closeLabel={t("app.close")} onClose={close}>
      {owner ? (
        <SheetOption label={t("editList.title")} onPress={() => goTo(`/lists/${detail.id}/edit`)} />
      ) : null}
      <SheetOption label={t("tags.manage")} onPress={() => goTo(`/lists/${detail.id}/tags`)} />
      <SheetOption
        label={t(owner ? "sharing.share" : "sharing.members")}
        onPress={() => goTo(`/lists/${detail.id}/members`)}
      />
      <Divider />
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
      <SheetOption label={t("lists.duplicate")} onPress={duplicate} />
      {actions.length > 0 ? <Divider /> : null}
      {actions.map((action) => (
        <SheetOption
          key={action}
          label={t(`bulk.${action}`)}
          danger={action === "deleteCompleted"}
          onPress={() => confirm(action)}
        />
      ))}
      {owner ? (
        <>
          <Divider />
          <SheetOption label={t("list.delete")} danger onPress={askToDelete} />
        </>
      ) : null}
    </Sheet>
  );
}

function Divider() {
  return <View className="mx-3 my-1 h-px bg-border" />;
}
