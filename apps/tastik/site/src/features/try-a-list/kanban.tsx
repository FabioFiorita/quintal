"use client";

import type { TransferMessage } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";
import { useId } from "react";
import type { Copy } from "../../copy.ts";
import { fill } from "../../prices.ts";
import { board } from "./board.ts";
import { columns, stages, type Board, type List } from "./list.ts";

const { Root, Column, Card } = createParts(board, { root: "div", column: "ul", card: "li" });

export function Kanban({
  list,
  text,
  fresh,
  onArrange,
}: {
  list: List;
  text: Copy["tryList"];
  fresh: string | undefined;
  onArrange: (board: Board) => void;
}) {
  const hint = useId();
  const names = new Map(list.items.map((entry) => [entry.id, entry.name]));
  const label = (stage: string) => text.stages[stage as keyof typeof text.stages] ?? stage;
  const message = (moved: TransferMessage) =>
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
      <Root
        className="board"
        lists={columns(list)}
        onListsChange={(next) => onArrange(next as Board)}
        order={stages}
        listLabel={label}
        message={message}
      >
        {({ lists }) =>
          stages.map((stage) => (
            <section className="column" key={stage}>
              <h4 id={`${hint}-${stage}`}>{label(stage)}</h4>
              <Column value={stage} className="drop" aria-labelledby={`${hint}-${stage}`}>
                {(lists[stage] ?? []).map((id) => (
                  <Card
                    key={id}
                    value={id}
                    className={id === fresh ? "card arrive" : "card"}
                    aria-describedby={hint}
                  >
                    <span className="card-name">{names.get(id)}</span>
                    <span className="grip" aria-hidden="true" />
                  </Card>
                ))}
              </Column>
            </section>
          ))
        }
      </Root>
    </>
  );
}
