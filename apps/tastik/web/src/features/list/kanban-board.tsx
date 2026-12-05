import { attachmentBadge, useMoveItem } from "@tastik/client";
import { stages, type Attachment, type Item, type Stage } from "@tastik/contracts";
import { useId } from "react";
import { useLanguage } from "../../language.tsx";
import {
  Board,
  BoardCard,
  BoardColumn,
  type BoardLists,
  type BoardMessage,
} from "../../ui/board.tsx";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { ItemMenu } from "./item-menu.tsx";
import { boardColumns, movedCard } from "./kanban.ts";

export function KanbanBoard({
  listId,
  items,
  attachments,
  onEdit,
}: {
  listId: string;
  items: readonly Item[];
  attachments: readonly Attachment[];
  onEdit: (itemId: string) => void;
}) {
  const { t } = useLanguage();
  const hint = useId();
  const move = useMoveItem();
  const names = new Map(items.map((item) => [item.id, item.name]));
  const cards = new Map(items.map((item) => [item.id, item]));
  const columns = boardColumns(items);
  const label = (stage: string) =>
    stages.includes(stage as Stage) ? t(`try.stage.${stage as Stage}`) : stage;
  const message = (moved: BoardMessage) =>
    t(`try.announce.${moved.type}`, {
      name: moved.label,
      column: moved.list,
      position: moved.position,
      total: moved.total,
    });

  function arrange(next: BoardLists) {
    const card = movedCard(columns, next);
    if (card) move.mutate({ listId, itemId: card.itemId, move: card.move });
  }

  return (
    <>
      <p id={hint} hidden>
        {t("try.cardHint")}
      </p>
      <Board
        lists={columns}
        onListsChange={arrange}
        order={stages}
        listLabel={label}
        message={message}
      >
        {({ lists }) =>
          stages.map((stage) => (
            <BoardColumn
              key={stage}
              value={stage}
              title={label(stage)}
              titleId={`${hint}-${stage}`}
            >
              {(lists[stage] ?? []).map((id) => (
                <BoardCard
                  key={id}
                  value={id}
                  label={names.get(id) ?? ""}
                  hint={hint}
                  open={{
                    label: t("list.editItem", { name: names.get(id) ?? "" }),
                    onOpen: () => onEdit(id),
                  }}
                >
                  <AttachmentBadge badge={attachmentBadge(attachments, id)} />
                  {cards.get(id) === undefined ? null : (
                    <ItemMenu
                      item={cards.get(id) as Item}
                      hasFiles={attachmentBadge(attachments, id) !== undefined}
                      onEdit={() => onEdit(id)}
                    />
                  )}
                </BoardCard>
              ))}
            </BoardColumn>
          ))
        }
      </Board>
    </>
  );
}
