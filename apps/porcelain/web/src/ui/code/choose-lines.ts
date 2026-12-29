import type { DiffRow, ChangeSide } from "@porcelain/contracts/rules";
import { useState, type MouseEvent, type PointerEvent } from "react";

export interface ChosenLines {
  readonly side: ChangeSide;
  readonly startLine: number;
  readonly endLine: number;
}

export interface Choosing {
  readonly chosen: ChosenLines | undefined;
  readonly dragging: boolean;
  readonly press: (row: DiffRow, event: PointerEvent) => void;
  readonly click: (row: DiffRow, event: MouseEvent) => void;
  readonly pass: (row: DiffRow) => void;
}

const sideOf = ({ kind }: DiffRow) => (kind === "removed" ? "before" : "after");

export function useChooseLines() {
  const [chosen, setChosen] = useState<ChosenLines & { readonly from: number }>();
  const [dragging, setDragging] = useState(false);

  const start = (row: DiffRow) => {
    const side = sideOf(row);
    const line = row[side];
    if (line !== null) setChosen({ side, from: line, startLine: line, endLine: line });
  };
  const extend = (row: DiffRow) => {
    const line = chosen && row[chosen.side];
    if (!chosen || line === null || line === undefined) return false;
    const { side, from } = chosen;
    setChosen({ side, from, startLine: Math.min(from, line), endLine: Math.max(from, line) });
    return true;
  };

  const choosing: Choosing = {
    chosen,
    dragging,
    press: (row, event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      event.preventDefault();
      if (!event.shiftKey || !extend(row)) start(row);
      setDragging(true);
      window.addEventListener("pointerup", () => setDragging(false), { once: true });
    },
    click: (row, { nativeEvent }) => {
      const byMouse =
        nativeEvent instanceof window.PointerEvent && nativeEvent.pointerType === "mouse";
      if (!byMouse && !extend(row)) start(row);
    },
    pass: (row) => {
      if (dragging) extend(row);
    },
  };
  return { choosing, clear: () => setChosen(undefined) };
}
