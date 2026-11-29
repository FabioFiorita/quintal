import type { ReactNode } from "react";
import { Surface } from "./surface.tsx";

export function List({ children }: { children: ReactNode }) {
  return (
    <Surface>
      <ul className="divide-y divide-border">{children}</ul>
    </Surface>
  );
}
