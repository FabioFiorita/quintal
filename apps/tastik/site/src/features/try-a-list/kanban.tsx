"use client";

import { useId } from "react";
import type { Copy } from "../../copy.ts";
import { fill } from "../../prices.ts";
import { Board, BoardCard, BoardColumn, type BoardMessage } from "../../ui/board.tsx";
import { columns, stages, type Board as Stages, type List } from "./list.ts";

export function Kanban({
  list,
  text,
  fresh,
  onArrange,
}: {
  list: List;
  text: Copy["tryList"];
  fresh: string | undefined;
  onArrange: (board: Stages) => void;
}) {
  const hint = useId();
  const names = new Map(list.items.map((entry) => [entry.id, entry.name]));
  const label = (stage: string) => text.stages[stage as keyof typeof text.stages] ?? stage;
  const message = (moved: BoardMessage) =>
    fill(text.announce[moved.type], {
      name: moved.label,
      column: moved.list,
      position: moved.position,
      total: moved.total,
    });

  return (
    <>
      <p id={hint} hidden>
        {text.cardHint}
      </p>
      <Board
        lists={columns(list)}
        onListsChange={(next) => onArrange(next as Stages)}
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
