import { listsInView, listViews, type ListView } from "@tastik/client";
import type { List } from "@tastik/contracts";
import { useState } from "react";
import { Choice, useLanguage } from "../../ui/index.ts";

export function useListsInView(lists: readonly List[]) {
  const { t } = useLanguage();
  const [view, setView] = useState<ListView>("all");
  const { shown, lists: visible } = listsInView(lists, view);
  const choice = lists.some((list) => list.shared) ? (
    <Choice
      scroll
      label={t("sharing.view")}
      options={listViews.map((option) => ({ value: option, label: t(`sharing.view.${option}`) }))}
      value={shown}
      onChange={setView}
    />
  ) : null;
  const nothing =
    shown === "all"
      ? undefined
      : t(shown === "withMe" ? "sharing.view.emptyWithMe" : "sharing.view.emptyByMe");
  return { visible, choice, nothing };
}
