import { cn } from "cn";
import type { ComponentProps } from "react";

export function Chip({
  selected,
  className,
  ...props
}: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs whitespace-nowrap transition-colors",
        selected
          ? "bg-raised text-foreground shadow-key ring-1 ring-edge"
          : "bg-pick text-muted-foreground hover:bg-edge/70 hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
