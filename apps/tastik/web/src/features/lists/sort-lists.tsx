import { listViews, useLists, usePreferences, useUpdatePreferences } from "@tastik/client";
import { listSorts, newAccountPreferences } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { sortWording } from "../sorting.ts";
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "../../ui/menu.tsx";
import { SortChoices, SortMenu } from "../../ui/sort-menu.tsx";
import { useWorkspace } from "../workspace/dialogs.ts";

export function SortLists({ size }: { size?: "icon-sm" | "icon-xs" }) {
  const { t } = useLanguage();
  const lists = useLists();
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const { listView, setListView } = useWorkspace();
  const sort = (preferences.data ?? newAccountPreferences).listSort;
  const wording = sortWording(t, sort);
  const anyShared = lists.data?.some((list) => list.shared) ?? false;

  return (
    <SortMenu label={t("lists.sort")} summary={wording.summary} size={size}>
      {anyShared ? (
        <>
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("sharing.view")}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={listView}
              onValueChange={(value) => {
                const chosen = listViews.find((view) => view === value);
                if (chosen) setListView(chosen);
              }}
            >
              {listViews.map((value) => (
                <DropdownMenuRadioItem key={value} value={value}>
                  {t(`sharing.view.${value}`)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </>
      ) : null}
      <SortChoices
        byLabel={t("sort.by")}
        orderLabel={t("sort.order")}
        sort={sort}
        options={listSorts.map((value) => ({ value, label: t(`sort.${value}`) }))}
        orders={wording.orders}
        onSortChange={(listSort) => updatePreferences.mutate({ listSort })}
      />
    </SortMenu>
  );
}
