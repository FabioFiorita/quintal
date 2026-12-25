import { useUpdateList, useUpdateListPreferences } from "@tastik/client";
import { itemSorts, type ListDetail } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { sortWording } from "../sorting.ts";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "../../ui/menu.tsx";
import { SortChoices, SortMenu } from "../../ui/sort-menu.tsx";

const allItems = "all";

export function ListView({
  list,
  filter,
  onFilterChange,
}: {
  list: ListDetail;
  filter: string | undefined;
  onFilterChange: (tagId: string | undefined) => void;
}) {
  const { t } = useLanguage();
  const update = useUpdateListPreferences();
  const updateList = useUpdateList();
  const { itemSort, showCompleted } = list.preferences;
  const wording = sortWording(t, itemSort);
  const sortable = list.kind !== "kanban";
  const tag = list.tags.find((entry) => entry.id === filter);
  const summary = [sortable ? wording.summary : undefined, tag?.name].filter(Boolean).join(", ");

  if (!sortable && list.tags.length === 0) return null;

  return (
    <SortMenu label={t("list.view")} summary={summary || t("tags.all")}>
      {sortable ? (
        <>
          <SortChoices
            byLabel={t("sort.by")}
            orderLabel={t("sort.order")}
            sort={itemSort}
            options={itemSorts.map((value) => ({ value, label: t(`sort.${value}`) }))}
            orders={wording.orders}
            onSortChange={({ by, ascending }) => {
              const toMyOrder = by === "manual" && itemSort.by !== "manual";
              const next = { by, ascending: toMyOrder || ascending };
              update.mutate({ listId: list.id, changes: { itemSort: next } });
            }}
          />
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={showCompleted}
            onCheckedChange={(next) =>
              update.mutate({ listId: list.id, changes: { showCompleted: next === true } })
            }
          >
            {t("list.showCompleted")}
          </DropdownMenuCheckboxItem>
          {list.role === "owner" && list.items.some((item) => item.kind === "calculator") ? (
            <DropdownMenuCheckboxItem
              checked={list.showTotal}
              onCheckedChange={(next) =>
                updateList.mutate({ listId: list.id, changes: { showTotal: next === true } })
              }
            >
              {t("editList.showTotal")}
            </DropdownMenuCheckboxItem>
          ) : null}
        </>
      ) : null}
      {list.tags.length === 0 ? null : (
        <>
          {sortable ? <DropdownMenuSeparator /> : null}
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("tags.filter")}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={filter ?? allItems}
              onValueChange={(value) => onFilterChange(value === allItems ? undefined : value)}
            >
              <DropdownMenuRadioItem value={allItems}>{t("tags.all")}</DropdownMenuRadioItem>
              {list.tags.map((entry) => (
                <DropdownMenuRadioItem key={entry.id} value={entry.id}>
                  {entry.name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </>
      )}
    </SortMenu>
  );
}
