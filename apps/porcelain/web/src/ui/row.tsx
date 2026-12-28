import { Item } from "@quintal/ui/shadcn/item";
import { cn } from "cn";
import type { ComponentProps } from "react";

export function Row({
  selected,
  className,
  ...props
}: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <Item
      render={<button type="button" aria-current={selected ? "true" : undefined} {...props} />}
      className={cn(
        "flex-nowrap items-stretch gap-0 rounded-lg border-0 px-3 py-2.5 text-left",
        selected ? "bg-pick" : "hover:bg-hover",
        className,
      )}
    />
  );
}
