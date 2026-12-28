import { cn } from "cn";
import type { ComponentProps } from "react";

export function Badge({
  tone,
  selected,
  className,
  ...props
}: ComponentProps<"button"> & { tone: "amber" | "quiet"; selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap tabular-nums transition-colors",
        tone === "amber"
          ? "bg-amber-soft text-amber-ink hover:bg-amber-mark"
          : "bg-pick text-muted-foreground hover:bg-edge/70 hover:text-foreground",
        selected && "ring-1 ring-current",
        className,
      )}
      {...props}
    />
  );
}
