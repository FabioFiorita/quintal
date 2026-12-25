import { attachmentBadge, useMoveItem } from "@tastik/client";
import { Badge } from "@quintal/ui/shadcn/badge";
import { stageColumns, type Attachment, type Item, type Tag } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { BoardCard, type BoardLists } from "../../ui/board.tsx";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { ItemContextMenu, ItemMenu, useItemActions } from "./item-menu.tsx";
import { movedCard } from "./kanban.ts";
import { StageBoard } from "./stage-board.tsx";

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
  const move = useMoveItem();

  function arrange(next: BoardLists) {
    const card = movedCard(stageColumns(items), next);
    if (card) move.mutate({ listId, itemId: card.itemId, move: card.move });
  }

  return (
    <StageBoard
      t={t}
      items={items}
      onArrange={arrange}
      renderCard={(item, hint) => (
        <KanbanCard
          item={item}
          tag={tags.find((tag) => tag.id === item.tagId)?.name}
          attachments={attachments}
          hint={hint}
          onEdit={() => onEdit(item.id)}
        />
      )}
    />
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
  const badge = attachmentBadge(t, attachments, item.id);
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
