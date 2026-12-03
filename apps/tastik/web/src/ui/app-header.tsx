import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function AppHeader({ homeLabel, account }: { homeLabel: string; account?: ReactNode }) {
  return (
    <header className="flex min-h-18 items-center justify-between gap-2">
      <Link
        to="/"
        className="inline-flex shrink-0 items-center gap-2.5 text-[20px] font-bold tracking-[-0.01em]"
        aria-label={homeLabel}
      >
        <img
          className="size-8 rounded-lg ring-1 ring-hairline"
          src={`${import.meta.env.BASE_URL}favicon.svg`}
          alt=""
          width="32"
          height="32"
        />
        Tastik
      </Link>
      {account}
    </header>
  );
}
