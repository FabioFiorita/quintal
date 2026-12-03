import { numbers } from "@tastik/i18n";
import { useDeleteItem, useDuplicateItem, useNewId } from "@tastik/client";
import type { Item } from "@tastik/contracts";
import { Alert } from "react-native";
import { Sheet, SheetOption, copyText, useLanguage } from "../../ui/index.ts";

function itemValue(item: Item, number: (value: number) => string): string | undefined {
  if (item.kind === "stepper") return number(item.count);
  if (item.kind === "calculator") return number(item.amount);
  return undefined;
}

export function ItemMenu({
  item,
  open,
  onClose,
  onDeleted,
}: {
  item: Item;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { t, locale } = useLanguage();
  const duplicateItem = useDuplicateItem();
  const deleteItem = useDeleteItem();
  const newId = useNewId();
  const value = itemValue(item, numbers(locale));
  const act = (action: () => void) => () => {
    onClose();
    action();
  };
  const copies = [
    { label: t("item.copyTitle"), text: item.name },
    { label: t("item.copyNotes"), text: item.notes || undefined },
    { label: t("item.copyLink"), text: item.url ?? undefined },
    { label: t("item.copyValue"), text: value },
  ];

  function remove() {
    Alert.alert(t("list.deleteItemTitle", { name: item.name }), undefined, [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () =>
          deleteItem.mutate({ listId: item.listId, itemId: item.id }, { onSuccess: onDeleted }),
      },
    ]);
  }

  return (
    <Sheet open={open} title={item.name} closeLabel={t("app.close")} onClose={onClose}>
      <SheetOption
        label={t("item.duplicate")}
        onPress={act(() =>
          duplicateItem.mutate({ listId: item.listId, itemId: item.id, copy: { id: newId() } }),
        )}
      />
      {copies.map(({ label, text }) =>
        text === undefined ? null : (
          <SheetOption key={label} label={label} onPress={act(() => void copyText(text))} />
        ),
      )}
      <SheetOption label={t("item.delete")} danger onPress={act(remove)} />
    </Sheet>
  );
}
