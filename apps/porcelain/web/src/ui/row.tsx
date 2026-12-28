import { cn } from "cn";
import type { ComponentProps } from "react";

export function Row({
  selected,
  className,
  ...props
}: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex w-full rounded-lg px-3 py-2.5 text-left transition-colors",
        selected ? "bg-pick" : "hover:bg-hover",
        className,
      )}
      {...props}
    />
  );
}
