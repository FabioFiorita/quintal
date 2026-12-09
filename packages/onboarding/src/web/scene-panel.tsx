import type { ReactNode } from "react";

export function ScenePanel({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 rounded-3xl bg-selected/10 px-4 py-5">{children}</div>;
}
