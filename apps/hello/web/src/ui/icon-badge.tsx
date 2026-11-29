import type { ReactNode } from "react";

export function IconBadge({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-11 place-items-center rounded-2xl bg-surface-muted text-primary"
    >
      {children}
    </span>
  );
}
