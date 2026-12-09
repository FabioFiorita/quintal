import {
  listsInView,
  listViews,
  sortedLists,
  type ListView,
  useIsOffline,
  useLists,
  usePreferences,
  useRefreshLists,
} from "@tastik/client";
import { newAccountPreferences, type AccountPreferences, type List } from "@tastik/contracts";
import { Stack, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  Button,
  Card,
  Choice,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  ListMark,
  ListScreen,
  Loading,
  Text,
  useLanguage,
  useWhenReady,
} from "../../ui/index.ts";
import { AccountButton } from "../account/button.tsx";
import { NotSavedYet, OfflineNote } from "../offline/note.tsx";
import { useMadeStarterList } from "../onboarding/made-list.ts";
import { ReadOnlyNote } from "../paywall/read-only-note.tsx";
import { Invitations } from "../sharing/invitations.tsx";
import { problemMessage } from "./problems.ts";
import { reopenOnLaunch } from "./reopen.ts";
import { ListSortSheet } from "./sort-sheet.tsx";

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

export function ListsScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const lists = useLists();
  const offline = useIsOffline();
  const preferences = usePreferences();
  const [sorting, setSorting] = useState(false);
  const [view, setView] = useState<ListView>("all");
  const sort = preferences.data?.listSort ?? newAccountPreferences.listSort;
  const made = useMadeStarterList();

  useWhenReady(made.opens, (listId) => {
    made.opened(listId);
    router.navigate(`/lists/${listId}?started=1`);
  });
  useWhenReady(
    lists.data && preferences.data && made.settled && !made.opens ? "ready" : undefined,
    () => {
      if (!lists.data || !preferences.data) return;
      const reopen = reopenOnLaunch(lists.data, preferences.data);
      if (reopen) router.navigate(`/lists/${reopen}`);
    },
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => <AccountButton />,
          headerRight: () => (
            <View className="flex-row items-center gap-1">
              <IconButton
                icon="search"
                label={t("search.title")}
                onPress={() => router.navigate("/search")}
              />
              <IconButton icon="sort" label={t("lists.sort")} onPress={() => setSorting(true)} />
              <IconButton
                icon="plus"
                label={t("lists.new")}
                onPress={() => router.navigate("/new-list")}
              />
            </View>
          ),
        }}
      />
      {lists.isPending && offline ? (
        <NotSavedYet />
      ) : lists.isPending || made.making ? (
        <Loading label={t("lists.title")} />
      ) : lists.data === undefined ? (
        <ErrorState
          title={problemMessage(t, lists.error)}
          retryLabel={t("app.retry")}
          onRetry={() => void lists.refetch()}
        />
      ) : (
        <ListsInView
          lists={lists.data}
          sort={sort}
          view={view}
          onViewChange={setView}
          header={
            offline ? (
              <OfflineNote />
            ) : made.failed ? (
              <StarterListNotMade onRetry={made.retry} />
            ) : undefined
          }
        />
      )}
      <ListSortSheet open={sorting} sort={sort} onClose={() => setSorting(false)} />
    </>
  );
}

function ListsInView({
  lists,
  sort,
  view,
  onViewChange,
  header,
}: {
  lists: readonly List[];
  sort: AccountPreferences["listSort"];
  view: ListView;
  onViewChange: (view: ListView) => void;
  header: ReactNode;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const { shown, lists: visible } = listsInView(lists, view);
  const anyShared = lists.some((list) => list.shared);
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
          {anyShared ? (
            <Choice
              scroll
              label={t("sharing.view")}
              options={listViews.map((option) => ({
                value: option,
                label: t(`sharing.view.${option}`),
              }))}
              value={shown}
              onChange={onViewChange}
            />
          ) : null}
        </View>
      }
      empty={
        shown === "all" ? (
          <EmptyState title={t("lists.empty")}>
            <Button label={t("lists.new")} onPress={() => router.navigate("/new-list")} />
          </EmptyState>
        ) : (
          <EmptyState
            title={t(shown === "withMe" ? "sharing.view.emptyWithMe" : "sharing.view.emptyByMe")}
          />
        )
      }
    />
  );
}
