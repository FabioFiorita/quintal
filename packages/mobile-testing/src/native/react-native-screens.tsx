import type { ReactNode } from "react";

export function FormSheet({ isOpen, children }: { isOpen?: boolean; children?: ReactNode }) {
  return isOpen ? <div role="dialog">{children}</div> : null;
}
