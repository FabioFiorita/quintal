import {
  sortedLists,
  useIsOffline,
  useLists,
  usePreferences,
  useRefreshLists,
} from "@tastik/client";
import type { List } from "@tastik/contracts";
import { Stack, useIsFocused, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  ListMark,
  ListScreen,
  Loading,
  TallyPicture,
  Text,
  useLanguage,
  useWhenReady,
  useWideScreen,
} from "../../ui/index.ts";
import { AccountButton } from "../account/button.tsx";
import { NotSavedYet, OfflineNote } from "../offline/note.tsx";
import { useMadeStarterList } from "../onboarding/made-list.ts";
import { ReadOnlyNote } from "../paywall/read-only-note.tsx";
import { Invitations } from "../sharing/invitations.tsx";
import { problemMessage } from "./problems.ts";
import { ListsBeside } from "./beside.tsx";
import { useNewList } from "./new-list.ts";
import { listToOpenBeside, reopenOnLaunch } from "./reopen.ts";
import { useListsInView } from "./shared-view.tsx";
import { ListSortSheet, useListSort } from "./sort-sheet.tsx";

function ListCard({ list }: { list: List }) {
  const { t } = useLanguage();
  const router = useRouter();
  const kind = t(`try.kind.${list.kind}`);
  const progress =
    list.itemCount === 0
      ? null
      : t("try.progress", { done: list.doneCount, total: list.itemCount });
  return (
    <Card
      label={t("lists.open", { name: list.name })}
      onPress={() => router.navigate(`/lists/${list.id}`)}
    >
      <View className="flex-row items-center gap-3">
        <ListMark icon={list.icon} color={list.color} />
        <View className="flex-1 gap-0.5">
          <Text variant="heading" lines={2}>
            {list.name}
          </Text>
          <View className="flex-row flex-wrap items-center justify-between gap-x-3">
            <View className="flex-row items-center gap-2">
              <Text variant="quiet">{kind}</Text>
              {list.shared ? (
                <View accessible accessibilityRole="image" accessibilityLabel={t("sharing.shared")}>
                  <Icon name="shared" size={16} tone="quiet" />
                </View>
              ) : null}
            </View>
            {progress ? <Text variant="quiet">{progress}</Text> : null}
          </View>
        </View>
        <Icon name="next" tone="quiet" />
      </View>
    </Card>
  );
}

function StarterListNotMade({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <Text>{t("onboarding.made.failed")}</Text>
      <Button kind="secondary" size="compact" label={t("app.retry")} onPress={onRetry} />
    </View>
  );
}

type StarterList = ReturnType<typeof useMadeStarterList>;

function useOpenFirst(made: StarterList) {
  const router = useRouter();
  const wide = useWideScreen();
  const inFront = useIsFocused();
  const lists = useLists().data;
  const preferences = usePreferences().data;
  const settled = made.settled && !made.opens;
  const ready = settled && lists && preferences ? { lists, preferences } : undefined;

  useWhenReady(made.opens, (listId) => {
    made.opened(listId);
    router.navigate(`/lists/${listId}?started=1`);
  });
  useWhenReady(ready ? "ready" : undefined, () => {
    if (!ready) return;
    const reopen = reopenOnLaunch(ready.lists, ready.preferences);
    if (reopen && !wide) router.navigate(`/lists/${reopen}`);
  });
  useWhenReady(
    ready && wide && inFront && !made.failed
      ? listToOpenBeside(ready.lists, ready.preferences)
      : undefined,
    (listId) => router.navigate(`/lists/${listId}`),
  );
}

export function ListsScreen() {
  const { t } = useLanguage();
  const lists = useLists();
  const offline = useIsOffline();
  const made = useMadeStarterList();
  const wide = useWideScreen();
  useOpenFirst(made);

  const waiting =
    lists.isPending && offline ? (
      <NotSavedYet />
    ) : lists.isPending || made.making ? (
      <Loading label={t("lists.title")} />
    ) : lists.data === undefined ? (
      <ErrorState
        title={problemMessage(t, lists.error)}
        retryLabel={t("app.retry")}
        onRetry={() => void lists.refetch()}
      />
    ) : null;
  const note = offline ? (
    <OfflineNote />
  ) : made.failed ? (
    <StarterListNotMade onRetry={made.retry} />
  ) : undefined;
  const known = lists.data ?? [];

  return wide ? (
    <ListsBeside openListId={undefined}>
      {waiting ?? <NoListOpen note={note} empty={known.length === 0} />}
    </ListsBeside>
  ) : (
    <ListsPage>{waiting ?? <ListsInView lists={known} header={note} />}</ListsPage>
  );
}

function ListsPage({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const router = useRouter();
  const newList = useNewList();
  const sort = useListSort();
  const [sorting, setSorting] = useState(false);
  return (
    <>
      <Stack.Screen
        options={{
          title: t("lists.title"),
          headerLargeTitleEnabled: true,
          headerLeft: () => <AccountButton />,
          headerRight: () => (
            <View className="flex-row items-center gap-1">
              <IconButton
                icon="search"
                label={t("search.title")}
                onPress={() => router.navigate("/search")}
              />
              <IconButton icon="sort" label={t("lists.sort")} onPress={() => setSorting(true)} />
              <IconButton icon="plus" label={t("lists.new")} onPress={newList} />
            </View>
          ),
        }}
      />
      {children}
      <ListSortSheet open={sorting} sort={sort} onClose={() => setSorting(false)} />
    </>
  );
}

function NoLists() {
  const { t } = useLanguage();
  const newList = useNewList();
  return (
    <EmptyState title={t("lists.empty")} hint={t("lists.emptyHint")} picture={<TallyPicture />}>
      <Button label={t("lists.new")} onPress={newList} />
    </EmptyState>
  );
}

function NoListOpen({ note, empty }: { note: ReactNode; empty: boolean }) {
  return (
    <>
      <Stack.Screen
        options={{ title: "", headerLargeTitleEnabled: false, headerRight: undefined }}
      />
      <ListScreen
        entries={[]}
        keyOf={String}
        render={() => <></>}
        header={note}
        empty={empty ? <NoLists /> : undefined}
      />
    </>
  );
}

function ListsInView({ lists, header }: { lists: readonly List[]; header: ReactNode }) {
  const sort = useListSort();
  const { visible, choice, nothing } = useListsInView(lists);
  const refresh = useRefreshLists();

  return (
    <ListScreen
      entries={sortedLists(visible, sort)}
      keyOf={(list) => list.id}
      render={(list) => <ListCard list={list} />}
      onRefresh={refresh}
      header={
        <View className="gap-3">
          {header}
          <ReadOnlyNote />
          <Invitations />
          {choice}
        </View>
      }
      empty={nothing === undefined ? <NoLists /> : <EmptyState title={nothing} />}
    />
  );
}
