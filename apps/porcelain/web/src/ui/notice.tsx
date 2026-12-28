import { cn } from "cn";
import type { ReactNode } from "react";
import { CircleAlertIcon } from "./icons.ts";

export function Notice({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2 rounded-lg bg-amber-soft py-1 pr-1 pl-3 text-sm text-amber-ink",
        className,
      )}
    >
      <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="flex-1 py-1">{children}</span>
      {action}
    </div>
  );
}

export function Quiet({
  picture,
  title,
  children,
}: {
  picture?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-3 px-6 py-12 text-center">
      {picture}
      <p className="font-heading text-xl font-semibold text-balance">{title}</p>
      {children}
    </div>
  );
}
