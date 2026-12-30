import { Item } from "@quintal/ui/shadcn/item";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

export const Tiles = ({ children }: { children: ReactNode }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2">
    {children}
  </ul>
);

export const Tile = ({ className, ...props }: ComponentProps<"button">) => (
  <li className="flex">
    <Item
      render={<button type="button" {...props} />}
      className={cn(
        "flex-col flex-nowrap items-stretch justify-between gap-2 rounded-xl border-border bg-raised px-3 py-2.5 text-left shadow-key hover:border-edge hover:bg-hover",
        className,
      )}
    />
  </li>
);
