import type { ItemSort, ListSort } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";

export function sortWording(t: Translate, sort: { by: ListSort | ItemSort; ascending: boolean }) {
  const orders =
    sort.by === "name"
      ? { ascending: t("sort.aToZ"), descending: t("sort.zToA") }
      : sort.by === "manual"
        ? { ascending: t("sort.topFirst"), descending: t("sort.bottomFirst") }
        : { ascending: t("sort.oldestFirst"), descending: t("sort.newestFirst") };
  return {
    orders,
    summary: t("sort.summary", {
      by: t(`sort.${sort.by}`),
      order: sort.ascending ? orders.ascending : orders.descending,
    }),
  };
}
