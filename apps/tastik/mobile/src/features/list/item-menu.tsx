import {
  attachmentsOf,
  itemCopies,
  useDeleteItem,
  useDuplicateItem,
  useList,
  useNewId,
} from "@tastik/client";
import type { Item } from "@tastik/contracts";
import {
  MenuSheet,
  copyText,
  useLanguage,
  type MenuOption,
  type MenuSection,
  useAskFirst,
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
  return (
    <MenuSheet
      title={item.name}
      titleVariant="name"
      sections={sections}
      open={open}
      onClose={onClose}
    />
  );
}

export function useItemMenu(
  item: Item,
  { first = [], onDelete }: { first?: readonly MenuOption[]; onDelete?: () => void } = {},
): readonly MenuSection[] {
  const { t, locale } = useLanguage();
  const askFirst = useAskFirst();
  const duplicateItem = useDuplicateItem();
  const deleteItem = useDeleteItem();
  const newId = useNewId();
  const list = useList(item.listId);
  const hasFiles = attachmentsOf(list.data?.attachments ?? [], item.id).length > 0;
  const copies = itemCopies(t, locale, item).map(({ label, text }) => ({
    label,
    onPress: () => void copyText(text),
  }));

  function copy() {
    duplicateItem.mutate({ listId: item.listId, itemId: item.id, copy: { id: newId() } });
  }

  function remove() {
    deleteItem.mutate({ listId: item.listId, itemId: item.id });
    onDelete?.();
  }

  function duplicate() {
    if (!hasFiles) {
      copy();
      return;
    }
    askFirst(
      t("item.duplicateWithoutFilesTitle", { name: item.name }),
      t("item.duplicateWithoutFilesDetail"),
      { label: t("item.duplicate"), onPress: copy },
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
