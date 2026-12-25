import {
  isListGone,
  taggedWith,
  useIsOffline,
  useItemChangeFailure,
  useLastOrganized,
  useList,
  useLists,
  usePreferences,
  useSession,
  useUpdatePreferences,
  useV4ActiveLists,
  v4Editing,
  visibleItems,
} from "@tastik/client";
import type { ListDetail } from "@tastik/contracts";
import { useLocalSearchParams, useNavigation, usePreventRemove, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  EmptyState,
  ErrorState,
  HeaderActions,
  Loading,
  TallyPicture,
  Text,
  useLanguage,
  useWhenReady,
} from "../../ui/index.ts";
import { useLeaveScreenOf } from "../lists/open-list.ts";
import { changeProblem, problemMessage } from "../lists/problems.ts";
import { NotSavedYet } from "../offline/note.tsx";
import { OrganizedNote } from "../organize/organized-note.tsx";
import { AddItem } from "./add-item.tsx";
import { stillSelected } from "./list-actions.ts";
import { ListHeader } from "./list-header.tsx";
import { ReorderableItems, SortedItems } from "./list-items.tsx";
import { useListMenu } from "./list-menu.tsx";
import { SelectBar } from "./select-bar.tsx";
import { DeletedNote } from "./undo-note.tsx";
import { useListViewMenu } from "./view-menu.ts";

interface OpenedWith {
  started?: boolean;
  adding?: boolean;
  onAdding?: () => void;
}

export function ListDetailScreen({ listId, ...openedWith }: OpenedWith & { listId: string }) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const list = useList(listId);
  const leaveScreen = useLeaveScreenOf(listId);
  const [deleting, setDeleting] = useState(false);

  if (list.isPending) return offline ? <NotSavedYet /> : <Loading label={t("lists.title")} />;
  const gone = isListGone(list.error);
  if (gone && deleting) return <View className="flex-1 bg-background" />;
  if (list.data === undefined || gone) {
    return (
      <ErrorState
        title={problemMessage(t, list.error)}
        {...(gone
          ? { action: { label: t("app.backToLists"), onPress: leaveScreen } }
          : { onRetry: () => void list.refetch() })}
      />
    );
  }
  return <OpenList {...openedWith} detail={list.data} onDeleting={setDeleting} />;
}

function useRememberOpenList(listId: string) {
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  useWhenReady(listId, (opened) => {
    if (preferences.data?.lastListId !== opened) updatePreferences.mutate({ lastListId: opened });
  });
}

function OpenList({
  detail,
  started = false,
  adding = false,
  onAdding,
  onDeleting,
}: OpenedWith & { detail: ListDetail; onDeleting: (deleting: boolean) => void }) {
  const { t } = useLanguage();
  const navigation = useNavigation();
  const changeFailure = changeProblem(t, useItemChangeFailure(detail.id));
  const router = useRouter();
  const { tag: filterId } = useLocalSearchParams<{ tag?: string }>();
  const [menuProblem, setMenuProblem] = useState<string>();
  const [selection, setSelection] = useState<ReadonlySet<string>>();
  const [added, setAdded] = useState<string>();
  const organized = useLastOrganized(detail.id);
  useRememberOpenList(detail.id);
  usePreventRemove(selection !== undefined, ({ data }) => {
    setSelection(undefined);
    if (data.action.type === "REPLACE") navigation.dispatch(data.action);
  });

  const filter = detail.tags.some((tag) => tag.id === filterId) ? filterId : undefined;
  const items = taggedWith(visibleItems(detail.items, detail.preferences), filter);
  const selected = selection ? stillSelected(selection, items) : undefined;
  const stopSelecting = () => setSelection(undefined);
  const view = useListViewMenu(detail, setMenuProblem);
  const menu = useListMenu(detail, {
    onSelect: () => setSelection(new Set()),
    onProblem: setMenuProblem,
    onDeleting,
  });
  const shown = {
    detail,
    items,
    filtered: filter !== undefined,
    added,
    onAddedShown: () => setAdded(undefined),
    header: (
      <ListHeader
        detail={detail}
        started={started}
        filter={filter}
        onFilter={(tag) => router.setParams({ tag })}
        selectedCount={selected?.length}
      />
    ),
    footer: (
      <View className="gap-2">
        {changeFailure ? <Text variant="error">{changeFailure}</Text> : null}
        {menuProblem ? <Text variant="error">{menuProblem}</Text> : null}
        {selected ? (
          <SelectBar detail={detail} itemIds={selected} onDone={stopSelecting} />
        ) : (
          <>
            {organized.last ? (
              <OrganizedNote
                key={organized.last.at}
                listId={detail.id}
                organized={organized.last}
                onDone={organized.dismiss}
              />
            ) : null}
            <DeletedNote listId={detail.id} />
            <AddToList
              detail={detail}
              tagId={filter}
              onAdded={(itemId) => {
                setAdded(itemId);
                organized.dismiss();
              }}
              opened={adding}
              onOpened={onAdding}
            />
          </>
        )}
      </View>
    ),
    empty:
      items.length > 0 ? null : <NothingShown detail={detail} filtered={filter !== undefined} />,
  };
  const reorders = detail.kind === "kanban" || detail.preferences.itemSort.by === "manual";
  return (
    <>
      <HeaderActions
        actions={
          selection
            ? [{ icon: "close", label: t("list.cancel"), onPress: stopSelecting }]
            : [
                { icon: "sort", label: t("list.view"), menu: view },
                { icon: "more", label: t("bulk.menu"), menu },
              ]
        }
      />
      {reorders && !selection ? (
        <ReorderableItems {...shown} />
      ) : (
        <SortedItems {...shown} selection={selection} onSelect={setSelection} />
      )}
    </>
  );
}

function AddToList({
  detail,
  ...adding
}: { detail: ListDetail } & Pick<
  Parameters<typeof AddItem>[0],
  "tagId" | "onAdded" | "opened" | "onOpened"
>) {
  const { t } = useLanguage();
  const me = useSession().data?.account.id;
  const editing = v4Editing(useV4ActiveLists().data, useLists().data ?? [], detail);
  if (editing === "full") return <Text variant="quiet">{t("v4Free.full")}</Text>;
  if (editing === "inactive" || editing === "reduce") return null;
  return (
    <AddItem
      {...adding}
      key={JSON.stringify([me, detail.id])}
      listId={detail.id}
      listKind={detail.kind}
      hasTags={detail.tags.length > 0}
    />
  );
}

function NothingShown({ detail, filtered }: { detail: ListDetail; filtered: boolean }) {
  const { t } = useLanguage();
  if (detail.items.length === 0) {
    return (
      <EmptyState title={t("list.empty")} hint={t("list.emptyHint")} picture={<TallyPicture />} />
    );
  }
  if (filtered) return <EmptyState title={t("tags.noMatches")} />;
  return (
    <EmptyState
      title={t("list.allHidden")}
      hint={t("list.allHiddenHint")}
      picture={<TallyPicture />}
    />
  );
}
