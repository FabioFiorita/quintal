import type { ReactNode } from "react";
export function ScrollViewContainer({
  keyboardDismissMode,
  children,
}: {
  keyboardDismissMode?: "none" | "on-drag" | "interactive";
  children?: ReactNode;
}) {
  return (
    <div data-testid="list" data-keyboard-dismiss={keyboardDismissMode}>
      {children}
    </div>
  );
}

export interface ReorderEvent {
  from: number;
  to: number;
}

export function NestedReorderableList<Item>({
  data,
  keyExtractor,
  renderItem,
  onReorder,
}: {
  data: readonly Item[];
  keyExtractor: (item: Item, index: number) => string;
  renderItem: (entry: { item: Item; index: number }) => ReactNode;
  onReorder: (event: ReorderEvent) => void;
}) {
  const drop = (node: HTMLDivElement | null) => {
    if (node !== null) Object.assign(node, { reorder: onReorder });
  };
  return (
    <div data-testid="reorderable" ref={drop}>
      {data.map((item, index) => (
        <div key={keyExtractor(item, index)}>{renderItem({ item, index })}</div>
      ))}
    </div>
  );
}

export function useReorderableDrag() {
  return () => {};
}
