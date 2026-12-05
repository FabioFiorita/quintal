import {
  sortedLists,
  useIsOffline,
  useLists,
  usePreferences,
  useUpdatePreferences,
} from "@tastik/client";
import { listSorts, newAccountPreferences, type List } from "@tastik/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { loadFailure } from "../saving.ts";
import { sortWording } from "../sorting.ts";
import { Alert, AlertAction, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Empty, EmptyDescription } from "../../ui/shadcn/empty.tsx";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { SortMenu } from "../../ui/sort-menu.tsx";
import { AppPage } from "../../app-page.tsx";
import { CreateListForm } from "./create-list-form.tsx";
import { ListRow } from "./list-row.tsx";
import { Invitations } from "../sharing/invitations.tsx";

const views = ["all", "withMe", "byMe"] as const;

type View = (typeof views)[number];

function inView(list: List, view: View) {
  if (view === "withMe") return list.role === "editor";
  if (view === "byMe") return list.role === "owner" && list.shared;
  return true;
}

export function ListsScreen() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const lists = useLists();
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const sort = (preferences.data ?? newAccountPreferences).listSort;
  const wording = sortWording(t, sort);
  const [view, setView] = useState<View>("all");
  const anyShared = lists.data?.some((list) => list.shared) ?? false;
  const shown = anyShared ? view : "all";
  const visible = lists.data?.filter((list) => inView(list, shown)) ?? [];

  return (
    <AppPage title={t("lists.title")}>
      <Invitations />
      <section aria-labelledby="your-lists" className="grid gap-2">
        <h2 id="your-lists" hidden>
          {t("lists.title")}
        </h2>
        {lists.isPending ? (
          <Alert role="status">
            <AlertDescription>{t(offline ? "offline.notSaved" : "lists.loading")}</AlertDescription>
          </Alert>
        ) : lists.data === undefined ? (
          <Alert variant="destructive">
            <AlertDescription>{t(loadFailure(lists.error, "lists.loadFailure"))}</AlertDescription>
            <AlertAction>
              <Button size="sm" type="button" onClick={() => void lists.refetch()}>
                {t("app.retry")}
              </Button>
            </AlertAction>
          </Alert>
        ) : lists.data.length === 0 ? (
          <Empty role="status" className="border">
            <EmptyDescription>{t("lists.empty")}</EmptyDescription>
          </Empty>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {anyShared ? (
                <MenuSelect
                  label={t("sharing.view")}
                  value={shown}
                  options={views.map((value) => ({ value, label: t(`sharing.view.${value}`) }))}
                  onValueChange={setView}
                />
              ) : null}
              <div className="ml-auto">
                <SortMenu
                  label={t("lists.sort")}
                  summary={wording.summary}
                  byLabel={t("sort.by")}
                  orderLabel={t("sort.order")}
                  sort={sort}
                  options={listSorts.map((value) => ({ value, label: t(`sort.${value}`) }))}
                  orders={wording.orders}
                  onSortChange={(listSort) => updatePreferences.mutate({ listSort })}
                />
              </div>
            </div>
            {visible.length === 0 ? (
              <Empty role="status" className="border">
                <EmptyDescription>
                  {t(shown === "withMe" ? "sharing.view.emptyWithMe" : "sharing.view.emptyByMe")}
                </EmptyDescription>
              </Empty>
            ) : (
              <ul className="grid gap-2">
                {sortedLists(visible, sort).map((list) => (
                  <ListRow key={list.id} list={list} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <CreateListForm />
    </AppPage>
  );
}
