import type { MenuSection } from "./menu.types.ts";

export type HeaderIcon =
  | "account"
  | "alert"
  | "archive"
  | "close"
  | "filter"
  | "more"
  | "next"
  | "plus"
  | "previous"
  | "search"
  | "settings"
  | "sidebar"
  | "sort";

interface HeaderButton {
  readonly icon: HeaderIcon;
  readonly label: string;
  readonly onPress: () => void;
}

interface HeaderMenu {
  readonly icon: HeaderIcon;
  readonly label: string;
  readonly about?: string;
  readonly menu: readonly MenuSection[];
}

export type HeaderAction = HeaderButton | HeaderMenu;

export interface HeaderActionsProps {
  readonly side?: "left" | "right";
  readonly actions: readonly HeaderAction[];
}
