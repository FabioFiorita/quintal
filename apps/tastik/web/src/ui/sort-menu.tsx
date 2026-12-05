import type { ReactNode } from "react";
import { ArrowUpDownIcon } from "./icons.ts";
import { Button } from "@quintal/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./menu.tsx";

export interface Sort<By extends string> {
  readonly by: By;
  readonly ascending: boolean;
}

export function SortMenu({
  label,
  summary,
  size,
  children,
}: {
  label: string;
  summary: string;
  size?: "icon-sm" | "icon-xs";
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={size ?? "icon-sm"}
            className="text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground"
            aria-label={`${label}: ${summary}`}
            title={label}
          />
        }
      >
        <ArrowUpDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-52">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SortChoices<By extends string>({
  byLabel,
  orderLabel,
  sort,
  options,
  orders,
  onSortChange,
}: {
  byLabel: string;
  orderLabel: string;
  sort: Sort<By>;
  options: readonly { value: By; label: string }[];
  orders: { ascending: string; descending: string };
  onSortChange: (sort: Sort<By>) => void;
}) {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>{byLabel}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sort.by}
          onValueChange={(value) => {
            const chosen = options.find((option) => option.value === value);
            if (chosen) onSortChange({ ...sort, by: chosen.value });
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuLabel>{orderLabel}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sort.ascending ? "ascending" : "descending"}
          onValueChange={(value) => onSortChange({ ...sort, ascending: value === "ascending" })}
        >
          <DropdownMenuRadioItem value="ascending">{orders.ascending}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="descending">{orders.descending}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>
    </>
  );
}
