import { listsInView, sortedLists, useIsOffline, useLists, usePreferences } from "@tastik/client";
import { newAccountPreferences } from "@tastik/contracts";
import { Navigate } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { loadFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/shadcn/button";
import { Empty, EmptyContent, EmptyDescription } from "@quintal/ui/shadcn/empty";
import { useMinWidth, workspaceWidths } from "../../ui/hooks/media-query.ts";
import { PlusIcon } from "../../ui/icons.ts";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Invitations } from "../sharing/invitations.tsx";
import { useWorkspace } from "../workspace/dialogs.ts";
import { WorkspacePage } from "../workspace/page.tsx";
import { ListRow } from "./list-row.tsx";
import { SortLists } from "./sort-lists.tsx";

export function ListsScreen() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const wide = useMinWidth(workspaceWidths.sidebar);
  const lists = useLists();
  const preferences = usePreferences();
  const { listView, openNewList } = useWorkspace();
  useShortcut("n", openNewList);
  const sort = (preferences.data ?? newAccountPreferences).listSort;
  const { shown, lists: visible } = listsInView(lists.data ?? [], listView);
  const first =
    lists.data?.find((list) => list.id === preferences.data?.lastListId) ??
    sortedLists(lists.data ?? [], sort)[0];

  if (wide && !preferences.isPending && first !== undefined) {
    return <Navigate to="/lists/$listId" params={{ listId: first.id }} replace />;
  }

  const newList = (
    <Button
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground"
      aria-label={t("lists.new")}
      title={t("lists.new")}
      onClick={openNewList}
    >
      <PlusIcon />
    </Button>
  );

  return (
    <WorkspacePage
      title={t("lists.title")}
      actions={
        wide || !lists.data?.length ? undefined : (
          <>
            <SortLists />
            {newList}
          </>
        )
      }
    >
      <div className="grid content-start gap-4 py-4">
        {wide ? null : (
          <div className="px-4 empty:hidden">
            <Invitations />
          </div>
        )}
        <section aria-labelledby="your-lists" className="grid">
          <h2 id="your-lists" hidden>
            {t("lists.title")}
          </h2>
          {lists.isPending ? (
            <Alert role="status" className="mx-4 w-auto">
              <AlertDescription>
                {t(offline ? "offline.notSaved" : "lists.loading")}
              </AlertDescription>
            </Alert>
          ) : lists.data === undefined ? (
            <Alert variant="destructive" className="mx-4 w-auto">
              <AlertDescription>
                {t(loadFailure(lists.error, "lists.loadFailure"))}
              </AlertDescription>
              <AlertAction>
                <Button size="sm" type="button" onClick={() => void lists.refetch()}>
                  {t("app.retry")}
                </Button>
              </AlertAction>
            </Alert>
          ) : lists.data.length === 0 ? (
            <div className="px-4">
              <Empty role="status" className="min-h-72 border border-dashed">
                <EmptyDescription>{t("lists.empty")}</EmptyDescription>
                <EmptyContent>
                  <Button onClick={openNewList}>
                    <PlusIcon data-icon="inline-start" />
                    {t("lists.new")}
                  </Button>
                </EmptyContent>
              </Empty>
            </div>
          ) : visible.length === 0 ? (
            <div className="px-4">
              <Empty role="status" className="border border-dashed">
                <EmptyDescription>
                  {t(shown === "withMe" ? "sharing.view.emptyWithMe" : "sharing.view.emptyByMe")}
                </EmptyDescription>
              </Empty>
            </div>
          ) : (
            <ul className="grid border-y">
              {sortedLists(visible, sort).map((list) => (
                <ListRow key={list.id} list={list} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </WorkspacePage>
  );
}
