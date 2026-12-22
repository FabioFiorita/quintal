import { numbers } from "@tastik/i18n";
import { attachmentsOf, useDeleteItem, useDuplicateItem, useList, useNewId } from "@tastik/client";
import { costOf, type Item } from "@tastik/contracts";
import { Alert } from "react-native";
import { Sheet, SheetOption, copyText, useLanguage } from "../../ui/index.ts";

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

export function ItemMenu({
  item,
  open,
  onClose,
  onDelete,
}: {
  item: Item;
  open: boolean;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const { t, locale } = useLanguage();
  const duplicateItem = useDuplicateItem();
  const remove = useAskToDeleteItem(item, onDelete);
  const newId = useNewId();
  const list = useList(item.listId);
  const hasFiles = attachmentsOf(list.data?.attachments ?? [], item.id).length > 0;
  const value = itemValue(item, numbers(locale, item.kind === "calculator" ? "amount" : undefined));
  const act = (action: () => void) => () => {
    onClose();
    action();
  };
  const copies = [
    { label: t("item.copyName"), text: item.name },
    { label: t("item.copyNotes"), text: item.notes || undefined },
    { label: t("item.copyLink"), text: item.url ?? undefined },
    { label: t("item.copyValue"), text: value },
  ];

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

  return (
    <Sheet menu open={open} title={item.name} closeLabel={t("app.close")} onClose={onClose}>
      <SheetOption label={t("item.duplicate")} onPress={act(duplicate)} />
      {copies.map(({ label, text }) =>
        text === undefined ? null : (
          <SheetOption key={label} label={label} onPress={act(() => void copyText(text))} />
        ),
      )}
      <SheetOption label={t("item.delete")} danger onPress={act(remove)} />
    </Sheet>
  );
}
