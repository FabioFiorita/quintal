import { stageColumns, stages, type StagedItem } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { Fragment, useId, type ReactNode } from "react";
import { Board, BoardColumn, type BoardLists, type BoardMessage } from "../../ui/board.tsx";

export function StageBoard<Entry extends StagedItem>({
  t,
  items,
  className,
  onArrange,
  renderCard,
}: {
  t: Translate;
  items: readonly Entry[];
  className?: string;
  onArrange: (next: BoardLists) => void;
  renderCard: (item: Entry, hint: string) => ReactNode;
}) {
  const hint = useId();
  const cards = new Map(items.map((item) => [item.id, item]));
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

  return (
    <>
      <p id={hint} hidden>
        {t("try.cardHint")}
      </p>
      <Board
        className={className}
        lists={stageColumns(items)}
        onListsChange={onArrange}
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
                return item && <Fragment key={id}>{renderCard(item, hint)}</Fragment>;
              })}
            </BoardColumn>
          ))
        }
      </Board>
    </>
  );
}
