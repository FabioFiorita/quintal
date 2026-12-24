import { numbers } from "@tastik/i18n";
import { attachmentsOf, useDeleteItem, useDuplicateItem, useList, useNewId } from "@tastik/client";
import { costOf, type Item } from "@tastik/contracts";
import { Alert } from "react-native";
import {
  MenuSheet,
  copyText,
  useLanguage,
  type MenuOption,
  type MenuSection,
} from "../../ui/index.ts";
import { useOpenOrganize } from "../organize/open.ts";

export function ItemMenu({
  item,
  open,
  onClose,
}: {
  item: Item;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const openOrganize = useOpenOrganize(useList(item.listId).data);
  const sections = useItemMenu(item, {
    first: openOrganize
      ? [{ label: t("capture.organize"), onPress: () => openOrganize(item.id) }]
      : [],
  });
  return <MenuSheet title={item.name} sections={sections} open={open} onClose={onClose} />;
}

function itemValue(item: Item, number: (value: number) => string): string | undefined {
  if (item.kind === "stepper") return number(item.count);
  if (item.kind === "calculator") return number(costOf(item));
  return undefined;
}

export function useAskToDeleteItem(item: Item, onDelete?: () => void) {
  const { t } = useLanguage();
  const deleteItem = useDeleteItem();
  return () =>
    Alert.alert(t("list.deleteItemTitle", { name: item.name }), undefined, [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () => {
          onDelete?.();
          deleteItem.mutate({ listId: item.listId, itemId: item.id });
        },
      },
    ]);
}

export function useItemMenu(
  item: Item,
  { first = [], onDelete }: { first?: readonly MenuOption[]; onDelete?: () => void } = {},
): readonly MenuSection[] {
  const { t, locale } = useLanguage();
  const duplicateItem = useDuplicateItem();
  const remove = useAskToDeleteItem(item, onDelete);
  const newId = useNewId();
  const list = useList(item.listId);
  const hasFiles = attachmentsOf(list.data?.attachments ?? [], item.id).length > 0;
  const value = itemValue(item, numbers(locale, item.kind === "calculator" ? "amount" : undefined));
  const copies = [
    { label: t("item.copyName"), text: item.name },
    { label: t("item.copyNotes"), text: item.notes },
    { label: t("item.copyLink"), text: item.url },
    { label: t("item.copyValue"), text: value },
  ].flatMap(({ label, text }) => (text ? [{ label, onPress: () => void copyText(text) }] : []));

  function copy() {
    duplicateItem.mutate({ listId: item.listId, itemId: item.id, copy: { id: newId() } });
  }

  function duplicate() {
    if (!hasFiles) {
      copy();
      return;
    }
    Alert.alert(
      t("item.duplicateWithoutFilesTitle", { name: item.name }),
      t("item.duplicateWithoutFilesDetail"),
      [
        { text: t("list.cancel"), style: "cancel" },
        { text: t("item.duplicate"), onPress: copy },
      ],
    );
  }

  return [
    {
      key: "copy",
      options: [...first, { label: t("item.duplicate"), onPress: duplicate }, ...copies],
    },
    { key: "delete", options: [{ label: t("item.delete"), danger: true, onPress: remove }] },
  ];
}
