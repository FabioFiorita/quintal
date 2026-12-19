import { isDone, listTotal } from "../lists/items.pure.ts";
import { visibleItems } from "../lists/order.pure.ts";
import { stages, type Stage } from "../lists/stages.pure.ts";

export const widgetLimits = { lists: 100, itemsPerList: 16 } as const;

type WidgetItemValues =
  | { readonly kind: "simple"; readonly done: boolean }
  | {
      readonly kind: "stepper";
      readonly done: boolean;
      readonly count: number;
      readonly step: number;
    }
  | { readonly kind: "calculator"; readonly done: boolean; readonly amount: number }
  | { readonly kind: "kanban"; readonly stage: Stage };

type ItemSource = WidgetItemValues & {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

interface ListSource<Kind extends string, Icon extends string, Color extends string> {
  readonly id: string;
  readonly name: string;
  readonly kind: Kind;
  readonly icon: Icon;
  readonly color: Color;
  readonly hideCheckboxes: boolean;
  readonly showTotal: boolean;
}

function widgetItem(item: ItemSource) {
  const { id, name } = item;
  switch (item.kind) {
    case "simple":
      return { id, name, kind: item.kind, done: item.done };
    case "stepper":
      return { id, name, kind: item.kind, done: item.done, count: item.count, step: item.step };
    case "calculator":
      return { id, name, kind: item.kind, done: item.done, amount: item.amount };
    case "kanban":
      return { id, name, kind: item.kind, stage: item.stage };
  }
}

function byStage(items: readonly ItemSource[]) {
  return stages.flatMap((stage) =>
    items.filter((item) => item.kind === "kanban" && item.stage === stage),
  );
}

/** One list as the widget shows it: the rows the phone app would show first, in the same order. */
export function widgetList<Kind extends string, Icon extends string, Color extends string>(
  list: ListSource<Kind, Icon, Color>,
  items: readonly ItemSource[],
  preferences: Parameters<typeof visibleItems>[1],
  readOnly: boolean,
) {
  const visible = visibleItems(items, preferences);
  const shown = list.kind === "kanban" ? byStage(visible) : visible;
  return {
    id: list.id,
    name: list.name,
    kind: list.kind,
    icon: list.icon,
    color: list.color,
    hideCheckboxes: list.hideCheckboxes && list.kind !== "kanban",
    total: list.showTotal ? listTotal(items) : null,
    itemCount: items.length,
    doneCount: items.filter(isDone).length,
    readOnly,
    items: shown.slice(0, widgetLimits.itemsPerList).map(widgetItem),
  };
}
