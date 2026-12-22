import { usePreferences, useUpdatePreferences } from "@tastik/client";
import type { ReactNode } from "react";
import {
  listSorts,
  newAccountPreferences,
  type AccountPreferences,
  type ItemSort,
} from "@tastik/contracts";
import { Sheet, SheetHeading, SheetOption, useLanguage } from "../../ui/index.ts";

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

export function SortSheet<By extends ItemSort>({
  open,
  title,
  options,
  sort,
  onChange,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  options: readonly By[];
  sort: Sort<By>;
  onChange: (sort: Sort<By>) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const labels = directions[sort.by];
  return (
    <Sheet menu open={open} title={title} closeLabel={t("app.close")} onClose={onClose}>
      {children}
      <SheetHeading>{t("sort.by")}</SheetHeading>
      {options.map((by) => (
        <SheetOption
          key={by}
          label={t(sortLabel(by))}
          selected={sort.by === by}
          onPress={() => onChange({ by, ascending: by === "manual" ? true : sort.ascending })}
        />
      ))}
      {labels ? (
        <>
          <SheetHeading>{t("sort.order")}</SheetHeading>
          <SheetOption
            label={t(labels[0])}
            selected={sort.ascending}
            onPress={() => onChange({ ...sort, ascending: true })}
          />
          <SheetOption
            label={t(labels[1])}
            selected={!sort.ascending}
            onPress={() => onChange({ ...sort, ascending: false })}
          />
        </>
      ) : null}
    </Sheet>
  );
}

export function useListSort() {
  return (usePreferences().data ?? newAccountPreferences).listSort;
}

export function ListSortSheet({
  open,
  sort,
  onClose,
}: {
  open: boolean;
  sort: AccountPreferences["listSort"];
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const updatePreferences = useUpdatePreferences();
  return (
    <SortSheet
      open={open}
      title={t("lists.sort")}
      options={listSorts}
      sort={sort}
      onChange={(listSort) => updatePreferences.mutate({ listSort })}
      onClose={onClose}
    />
  );
}
