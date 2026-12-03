import { useUpdateListPreferences } from "@tastik/client";
import { itemSorts, type ListDetail } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { sortWording } from "../sorting.ts";
import { SortMenu } from "../../ui/sort-menu.tsx";
import { SwitchField } from "../../ui/switch-field.tsx";

export function ListView({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const update = useUpdateListPreferences();
  const { itemSort, showCompleted } = list.preferences;
  const wording = sortWording(t, itemSort);

  return (
    <>
      <div className="mr-auto">
        <SwitchField
          label={t("list.showCompleted")}
          checked={showCompleted}
          onCheckedChange={(next) =>
            update.mutate({ listId: list.id, changes: { showCompleted: next } })
          }
        />
      </div>
      <SortMenu
        label={t("list.sortItems")}
        summary={wording.summary}
        byLabel={t("sort.by")}
        orderLabel={t("sort.order")}
        sort={itemSort}
        options={itemSorts.map((value) => ({ value, label: t(`sort.${value}`) }))}
        orders={wording.orders}
        onSortChange={(next) => update.mutate({ listId: list.id, changes: { itemSort: next } })}
      />
    </>
  );
}
