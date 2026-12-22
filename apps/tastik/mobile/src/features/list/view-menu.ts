import { useUpdateList, useUpdateListPreferences } from "@tastik/client";
import {
  itemSorts,
  listSettingsFor,
  type ListDetail,
  type ListPreferences,
} from "@tastik/contracts";
import { useLanguage, type MenuSection } from "../../ui/index.ts";
import { changeProblem } from "../lists/problems.ts";
import { useSortMenu } from "../lists/sort-menu.ts";

export function useListViewMenu(
  detail: ListDetail,
  onProblem: (problem: string | undefined) => void,
): readonly MenuSection[] {
  const { t } = useLanguage();
  const { id: listId, preferences, showTotal } = detail;
  const { showCompleted } = preferences;
  const update = useUpdateList();
  const updatePreferences = useUpdateListPreferences();
  const change = (changes: Partial<ListPreferences>) =>
    updatePreferences.mutate({ listId, changes });
  const sort = useSortMenu({
    options: itemSorts,
    sort: preferences.itemSort,
    onChange: (itemSort) => change({ itemSort }),
  });
  function toggleTotal() {
    onProblem(undefined);
    update.mutate(
      { listId, changes: { showTotal: !showTotal } },
      { onError: (error) => onProblem(changeProblem(t, error)) },
    );
  }
  return [
    {
      key: "show",
      options: [
        {
          label: t("list.showCompleted"),
          selected: showCompleted,
          onPress: () => change({ showCompleted: !showCompleted }),
        },
        ...(detail.role === "owner" && listSettingsFor(detail.kind).showTotal
          ? [{ label: t("editList.showTotal"), selected: showTotal, onPress: toggleTotal }]
          : []),
      ],
    },
    ...sort,
  ];
}
