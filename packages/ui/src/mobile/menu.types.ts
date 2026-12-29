import type { ReactElement, ReactNode } from "react";

export interface MenuOption {
  readonly label: string;
  readonly selected?: boolean;
  readonly danger?: boolean;
  readonly onPress: () => void;
}

export interface MenuSection {
  readonly key: string;
  readonly title?: string;
  readonly options: readonly MenuOption[];
}

export interface MenuProps {
  readonly label: string;
  readonly title: string;
  readonly sections: readonly MenuSection[];
  readonly fill?: boolean;
  readonly children: (open: () => void) => ReactElement;
}

export interface HoldMenuProps {
  readonly href: string;
  readonly label: string;
  readonly title: string;
  readonly sections: readonly MenuSection[];
  readonly className?: string;
  readonly children: ReactNode;
}

export function shownSections(sections: readonly MenuSection[]) {
  return sections.filter(({ options }) => options.length > 0);
}
