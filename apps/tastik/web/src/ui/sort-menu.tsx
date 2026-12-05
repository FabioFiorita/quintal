import { ArrowUpDownIcon } from "lucide-react";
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
} from "@quintal/ui/shadcn/dropdown-menu";

export interface Sort<By extends string> {
  readonly by: By;
  readonly ascending: boolean;
}

export function SortMenu<By extends string>({
  label,
  summary,
  byLabel,
  orderLabel,
  sort,
  options,
  orders,
  onSortChange,
}: {
  label: string;
  summary: string;
  byLabel: string;
  orderLabel: string;
  sort: Sort<By>;
  options: readonly { value: By; label: string }[];
  orders: { ascending: string; descending: string };
  onSortChange: (sort: Sort<By>) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="max-w-full"
            aria-label={`${label}: ${summary}`}
          />
        }
      >
        <ArrowUpDownIcon data-icon="inline-start" />
        <span className="truncate">{summary}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
