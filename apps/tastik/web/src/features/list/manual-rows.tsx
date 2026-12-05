import { addedByName, attachmentBadge, placement, useMoveItem } from "@tastik/client";
import type { Item, ListDetail } from "@tastik/contracts";
import { useId } from "react";
import { useLanguage } from "../../language.tsx";
import { ReorderList, type ReorderListMessage } from "../../ui/reorder-list.tsx";
import { ItemRow } from "./item-row.tsx";

export function ManualRows({
  list,
  me,
  items,
  selectedId,
  onEdit,
}: {
  list: ListDetail;
  me: string | undefined;
  items: readonly Item[];
  selectedId: string | undefined;
  onEdit: (itemId: string) => void;
}) {
  const { t } = useLanguage();
  const hint = useId();
  const move = useMoveItem();
  const byId = new Map(items.map((item) => [item.id, item]));
  const shown = items.map((item) => item.id);
  const message = (moved: ReorderListMessage) =>
    t(`list.announce.${moved.type}`, {
      name: moved.label,
      position: moved.position,
      total: moved.total,
    });

  function arrange(next: string[]) {
    const placed = placement(
      list.items.map((item) => item.id),
      shown,
      next,
      list.preferences.itemSort.ascending,
    );
    if (placed) move.mutate({ listId: list.id, itemId: placed.itemId, move: placed.move });
  }

  return (
    <>
      <p id={hint} hidden>
        {t("try.cardHint")}
      </p>
      <ReorderList
        className="grid content-start"
        order={shown}
        label={(key) => byId.get(key)?.name ?? ""}
        message={message}
        onOrderChange={arrange}
      >
        {({ order }) =>
          order.map((id) => {
            const item = byId.get(id);
            return item === undefined ? null : (
              <ItemRow
                key={id}
                item={item}
                attachments={attachmentBadge(list.attachments, item.id)}
                addedBy={addedByName(list, item, me)}
                hideCheckbox={list.hideCheckboxes}
                reorderHint={hint}
                selected={id === selectedId}
                onEdit={() => onEdit(id)}
              />
            );
          })
        }
      </ReorderList>
    </>
  );
}
