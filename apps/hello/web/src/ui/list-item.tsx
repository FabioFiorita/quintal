import type { ReactNode } from "react";

export function ListItem({ children }: { children: ReactNode }) {
  return <li className="px-4 py-4 font-medium wrap-anywhere sm:px-5">{children}</li>;
}
