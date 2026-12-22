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
import { Alert } from "react-native";
import { copyText, useLanguage, type MenuSection } from "../../ui/index.ts";
import { copyName } from "../lists/copy-name.ts";
import { useLeaveScreenOf, useOpenList } from "../lists/open-list.ts";
import { changeProblem } from "../lists/problems.ts";
import { useOpenOrganize } from "../organize/open.ts";
import { listActionChanges, listActions, type ListAction } from "./list-actions.ts";

export function useListMenu(
  detail: ListDetail,
  {
    onSelect,
    onProblem,
    onDeleting,
  }: {
    onSelect: () => void;
    onProblem: (problem: string | undefined) => void;
    onDeleting: (deleting: boolean) => void;
  },
): readonly MenuSection[] {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const openList = useOpenList();
  const leaveScreen = useLeaveScreenOf(detail.id);
  const bulkItems = useBulkItems();
  const duplicateList = useDuplicateList();
  const deleteList = useDeleteList();
  const newId = useNewId();
  const openOrganize = useOpenOrganize(detail);
  const owner = detail.role === "owner";
  const actions = listActions(detail.items);
  const goTo = (path: Href) => () => router.navigate(path);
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
    void copyText(markdown);
  }
  function confirm(action: ListAction) {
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
    Alert.alert(t("list.deleteTitle", { name: detail.name }), t("list.deleteDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      { text: t("list.deleteConfirm"), style: "destructive", onPress: () => void remove() },
    ]);
  }

  return [
    {
      key: "list",
      options: [
        ...(owner
          ? [{ label: t("editList.title"), onPress: goTo(`/lists/${detail.id}/edit`) }]
          : []),
        { label: t("tags.manage"), onPress: goTo(`/lists/${detail.id}/tags`) },
        {
          label: t(owner ? "sharing.share" : "sharing.members"),
          onPress: goTo(`/lists/${detail.id}/members`),
        },
      ],
    },
    {
      key: "items",
      options: [
        ...(openOrganize && detail.items.length > 0
          ? [{ label: t("organize.items"), onPress: () => openOrganize() }]
          : []),
        ...(detail.items.length > 0 ? [{ label: t("bulk.select"), onPress: onSelect }] : []),
        { label: t("copyList.markdown"), onPress: copyMarkdown },
        { label: t("lists.duplicate"), onPress: duplicate },
      ],
    },
    {
      key: "completed",
      options: actions.map((action) => ({
        label: t(`bulk.${action}`),
        danger: action === "deleteCompleted",
        onPress: () => confirm(action),
      })),
    },
    {
      key: "delete",
      options: owner ? [{ label: t("list.delete"), danger: true, onPress: askToDelete }] : [],
    },
  ];
}
