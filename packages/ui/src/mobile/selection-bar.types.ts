import type { MenuSection } from "./menu.types.ts";

type SelectionIcon = "complete" | "reopen" | "tag" | "duplicate" | "delete";

interface SelectionButton {
  readonly icon: SelectionIcon;
  readonly label: string;
  readonly onPress: () => void;
}

interface SelectionMenu {
  readonly icon: SelectionIcon;
  readonly label: string;
  readonly menu: readonly MenuSection[];
}

export type SelectionAction = SelectionButton | SelectionMenu;

export interface SelectionBarProps {
  readonly actions: readonly SelectionAction[];
}
