import type { ComponentProps } from "react";
import { FlatList } from "./react-native.tsx";

export interface ReorderEvent {
  from: number;
  to: number;
}

export default function ReorderableList<Item>({
  onReorder,
  dragBounds,
  ...list
}: ComponentProps<typeof FlatList<Item>> & {
  onReorder: (event: ReorderEvent) => void;
  dragBounds?: ReadonlyArray<readonly [first: number, last: number]>;
}) {
  const drag = (from: number, over: number) => {
    const [first, last] = dragBounds?.[from] ?? [0, list.data.length - 1];
    const to = Math.min(last, Math.max(first, over));
    if (to !== from) onReorder({ from, to });
  };
  const handle = (node: HTMLDivElement | null) => {
    if (node !== null) Object.assign(node, { drag });
  };
  return (
    <div data-testid="reorderable" ref={handle}>
      <FlatList {...list} contentInsetAdjustmentBehavior="automatic" />
    </div>
  );
}

export function useReorderableDrag() {
  return () => {};
}
