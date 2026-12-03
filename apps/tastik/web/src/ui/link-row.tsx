import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function ListLink({
  listId,
  name,
  detail,
}: {
  listId: string;
  name: string;
  detail: ReactNode;
}) {
  return (
    <Link
      to="/lists/$listId"
      params={{ listId }}
      className="flex min-h-16 items-center justify-between gap-3 rounded-card bg-card px-5 py-3 ring-1 ring-hairline transition-[scale,background-color] duration-150 hover:bg-control-hover active:scale-[0.99]"
    >
      <span className="truncate text-[18px] font-semibold">{name}</span>
      <span className="flex-none text-[15px] text-text-quiet">{detail}</span>
    </Link>
  );
}
