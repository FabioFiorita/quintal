import { usePreferences, useUpdatePreferences } from "@tastik/client";
import { listSorts, newAccountPreferences, type ItemSort } from "@tastik/contracts";
import { useLanguage, type MenuSection } from "../../ui/index.ts";

interface Sort<By extends ItemSort> {
  readonly by: By;
  readonly ascending: boolean;
}

const sortLabels = {
  manual: "sort.manual",
  created: "sort.created",
  updated: "sort.updated",
  name: "sort.name",
} as const satisfies Record<ItemSort, string>;

const sortLabel = (by: ItemSort) => sortLabels[by];

const directions = {
  manual: undefined,
  created: ["sort.oldestFirst", "sort.newestFirst"],
  updated: ["sort.oldestFirst", "sort.newestFirst"],
  name: ["sort.aToZ", "sort.zToA"],
} as const;

export function useSortMenu<By extends ItemSort>({
  options,
  sort,
  onChange,
}: {
  options: readonly By[];
  sort: Sort<By>;
  onChange: (sort: Sort<By>) => void;
}): readonly MenuSection[] {
  const { t } = useLanguage();
  const labels = directions[sort.by];
  return [
    {
      key: "by",
      title: t("sort.by"),
      options: options.map((by) => ({
        label: t(sortLabel(by)),
        selected: sort.by === by,
        onPress: () => onChange({ by, ascending: by === "manual" ? true : sort.ascending }),
      })),
    },
    {
      key: "order",
      title: t("sort.order"),
      options: (labels ?? []).map((label, index) => {
        const ascending = index === 0;
        return {
          label: t(label),
          selected: sort.ascending === ascending,
          onPress: () => onChange({ ...sort, ascending }),
        };
      }),
    },
  ];
}

export function useListSort() {
  return (usePreferences().data ?? newAccountPreferences).listSort;
}

export function useListSortMenu() {
  const updatePreferences = useUpdatePreferences();
  return useSortMenu({
    options: listSorts,
    sort: useListSort(),
    onChange: (listSort) => updatePreferences.mutate({ listSort }),
  });
}
