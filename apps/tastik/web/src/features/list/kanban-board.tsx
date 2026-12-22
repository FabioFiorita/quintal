import { attachmentBadge, useMoveItem } from "@tastik/client";
import { Badge } from "@quintal/ui/shadcn/badge";
import { stages, type Attachment, type Item, type Tag } from "@tastik/contracts";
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
import { ItemContextMenu, ItemMenu, useItemActions } from "./item-menu.tsx";
import { boardColumns, movedCard } from "./kanban.ts";

export function KanbanBoard({
  listId,
  items,
  tags,
  attachments,
  onEdit,
}: {
  listId: string;
  items: readonly Item[];
  tags: readonly Tag[];
  attachments: readonly Attachment[];
  onEdit: (itemId: string) => void;
}) {
  const { t } = useLanguage();
  const hint = useId();
  const move = useMoveItem();
  const cards = new Map(items.map((item) => [item.id, item]));
  const columns = boardColumns(items);
  const label = (column: string) => {
    const stage = stages.find((known) => known === column);
    return stage ? t(`try.stage.${stage}`) : column;
  };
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
              {(lists[stage] ?? []).map((id) => {
                const item = cards.get(id);
                return item === undefined ? null : (
                  <KanbanCard
                    key={id}
                    item={item}
                    tag={tags.find((tag) => tag.id === item.tagId)?.name}
                    attachments={attachments}
                    hint={hint}
                    onEdit={() => onEdit(id)}
                  />
                );
              })}
            </BoardColumn>
          ))
        }
      </Board>
    </>
  );
}

function KanbanCard({
  item,
  tag,
  attachments,
  hint,
  onEdit,
}: {
  item: Item;
  tag: string | undefined;
  attachments: readonly Attachment[];
  hint: string;
  onEdit: () => void;
}) {
  const { t } = useLanguage();
  const badge = attachmentBadge(attachments, item.id);
  const actions = useItemActions({ item, hasFiles: badge !== undefined, onEdit });
  return (
    <ItemContextMenu
      actions={actions}
      row={({ children: _children, ...props }) => (
        <BoardCard
          {...props}
          value={item.id}
          label={item.name}
          hint={hint}
          open={{ label: t("list.editItem", { name: item.name }), onOpen: onEdit }}
          detail={
            tag === undefined ? null : (
              <Badge variant="secondary" className="max-w-full">
                <span className="truncate">{tag}</span>
              </Badge>
            )
          }
        >
          <AttachmentBadge badge={badge} />
          <ItemMenu actions={actions} />
          {actions.dialogs}
        </BoardCard>
      )}
    />
  );
}
