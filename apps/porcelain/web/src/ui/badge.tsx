import { Toggle } from "@quintal/ui/shadcn/toggle";
import { cn } from "cn";
import type { ComponentProps } from "react";

export function Badge({
  tone,
  selected,
  className,
  ...props
}: Omit<ComponentProps<typeof Toggle>, "pressed" | "className"> & {
  tone: "amber" | "quiet";
  selected: boolean;
  className?: string;
}) {
  return (
    <Toggle
      pressed={selected}
      className={cn(
        "h-6 shrink-0 gap-1.5 rounded-md px-2 text-xs tabular-nums aria-pressed:ring-1 aria-pressed:ring-current",
        tone === "amber"
          ? "bg-amber-soft text-amber-ink hover:bg-amber-mark hover:text-amber-ink aria-pressed:bg-amber-soft"
          : "bg-pick text-muted-foreground hover:bg-edge/70 aria-pressed:bg-pick",
        className,
      )}
      {...props}
    />
  );
}
