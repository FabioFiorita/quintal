import {
  listsInView,
  sortedLists,
  useIsOffline,
  useLists,
  usePreferences,
  useReceivedInvitations,
} from "@tastik/client";
import { newAccountPreferences } from "@tastik/contracts";
import { Navigate } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { loadFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button, IconButton } from "@quintal/ui/web";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@quintal/ui/shadcn/empty";
import { useMinWidth, workspaceWidths } from "../../ui/hooks/media-query.ts";
import { PlusIcon } from "../../ui/icons.ts";
import { useShortcut } from "../../ui/shortcuts.ts";
import { TallyPicture } from "../../ui/tally.tsx";
import { StarterListNotMade } from "../onboarding/not-made-note.tsx";
import { Invitations } from "../sharing/invitations.tsx";
import { useWorkspace } from "../workspace/dialogs.ts";
import { WorkspacePage } from "../workspace/page.tsx";
import { ListRow } from "./list-row.tsx";
import { SortLists } from "./sort-lists.tsx";

export function ListsScreen() {
  const { t } = useLanguage();
  const wide = useMinWidth(workspaceWidths.sidebar);
  const lists = useLists();
  const preferences = usePreferences();
  const invitations = useReceivedInvitations();
  const invited = !wide && (invitations.data?.length ?? 0) > 0;
  const { openNewList } = useWorkspace();
  useShortcut("n", openNewList);
  const sort = (preferences.data ?? newAccountPreferences).listSort;
  const first =
    lists.data?.find((list) => list.id === preferences.data?.lastListId) ??
    sortedLists(lists.data ?? [], sort)[0];

  if (wide && !preferences.isPending && first !== undefined) {
    return <Navigate to="/lists/$listId" params={{ listId: first.id }} replace />;
  }

  const newList = (
    <IconButton label={t("lists.new")} className="text-muted-foreground" onClick={openNewList}>
      <PlusIcon />
    </IconButton>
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
      <div className="grid content-start pb-4">
        <StarterListNotMade />
        {wide ? null : (
          <div className="px-4 pt-4 empty:hidden">
            <Invitations />
          </div>
        )}
        <section aria-labelledby="your-lists" className="grid">
          <h2 id="your-lists" hidden>
            {t("lists.title")}
          </h2>
          <YourLists bordered={invited} />
        </section>
      </div>
    </WorkspacePage>
  );
}

function YourLists({ bordered }: { bordered: boolean }) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const lists = useLists();
  const sort = (usePreferences().data ?? newAccountPreferences).listSort;
  const { listView, openNewList } = useWorkspace();

  if (lists.isPending) {
    return (
      <Alert role="status" className="mx-4 mt-4 w-auto">
        <AlertDescription>{t(offline ? "offline.notSaved" : "lists.loading")}</AlertDescription>
      </Alert>
    );
  }
  if (lists.data === undefined) {
    return (
      <Alert variant="destructive" className="mx-4 mt-4 w-auto">
        <AlertDescription>{t(loadFailure(lists.error, "lists.loadFailure"))}</AlertDescription>
        <AlertAction>
          <Button size="sm" type="button" onClick={() => void lists.refetch()}>
            {t("app.retry")}
          </Button>
        </AlertAction>
      </Alert>
    );
  }
  if (lists.data.length === 0) {
    return (
      <div className="px-4 pt-4">
        <Empty role="status" className="min-h-72 border border-dashed">
          <TallyPicture />
          <EmptyHeader>
            <EmptyTitle>{t("lists.empty")}</EmptyTitle>
            <EmptyDescription>{t("lists.emptyHint")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={openNewList}>
              <PlusIcon data-icon="inline-start" />
              {t("lists.new")}
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }
  const { shown, lists: visible } = listsInView(lists.data, listView);
  if (visible.length === 0) {
    return (
      <div className="px-4 pt-4">
        <Empty role="status" className="border border-dashed">
          <EmptyDescription>
            {t(shown === "withMe" ? "sharing.view.emptyWithMe" : "sharing.view.emptyByMe")}
          </EmptyDescription>
        </Empty>
      </div>
    );
  }
  return (
    <ul className={bordered ? "mt-4 grid border-y" : "grid border-b"}>
      {sortedLists(visible, sort).map((list) => (
        <ListRow key={list.id} list={list} />
      ))}
    </ul>
  );
}
