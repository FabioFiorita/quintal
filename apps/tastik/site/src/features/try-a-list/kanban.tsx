"use client";

import { stages } from "@tastik/contracts";
import { translator, type Locale } from "@tastik/i18n";
import { useId } from "react";
import {
  Board,
  BoardCard,
  BoardColumn,
  type BoardLists,
  type BoardMessage,
} from "../../ui/board.tsx";
import { columns, type List } from "./list.ts";

export function Kanban({
  list,
  locale,
  fresh,
  onArrange,
}: {
  list: List;
  locale: Locale;
  fresh: string | undefined;
  onArrange: (board: BoardLists) => void;
}) {
  const t = translator(locale);
  const hint = useId();
  const names = new Map(list.items.map((entry) => [entry.id, entry.name]));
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
        lists={columns(list)}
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
              {(lists[stage] ?? []).map((id) => (
                <BoardCard
                  key={id}
                  value={id}
                  label={names.get(id) ?? ""}
                  hint={hint}
                  arriving={id === fresh}
                />
              ))}
            </BoardColumn>
          ))
        }
      </Board>
    </>
  );
}
