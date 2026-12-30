import type { ReactNode } from "react";

export interface SheetProps {
  readonly open: boolean;
  readonly title: string;
  readonly locked?: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}
