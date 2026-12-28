import { Toggle } from "@quintal/ui/shadcn/toggle";
import type { ComponentProps } from "react";

export function Chip({
  selected,
  ...props
}: Omit<ComponentProps<typeof Toggle>, "pressed" | "className"> & { selected: boolean }) {
  return (
    <Toggle
      pressed={selected}
      className="h-7 shrink-0 gap-1.5 rounded-md bg-pick px-2.5 font-mono text-xs font-normal text-muted-foreground hover:bg-edge/70 aria-pressed:bg-raised aria-pressed:text-foreground aria-pressed:shadow-key aria-pressed:ring-1 aria-pressed:ring-edge"
      {...props}
    />
  );
}
