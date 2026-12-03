import { numbers } from "@tastik/i18n";
import {
  TastikApiError,
  listTotal,
  useItemChangeFailure,
  useList,
  usePreferences,
  useUpdatePreferences,
  visibleItems,
} from "@tastik/client";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  EmptyState,
  ErrorState,
  IconButton,
  ListScreen,
  Loading,
  Rows,
  Text,
  useLanguage,
  useWhenReady,
} from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";
import { AddItem } from "./add-item.tsx";
import { Board } from "./board.tsx";
import { ItemRow } from "./rows.tsx";
import { ListViewSheet } from "./view-sheet.tsx";

export function ListDetailScreen({ listId }: { listId: string }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const list = useList(listId);
  const changeFailure = useItemChangeFailure(listId);
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const [viewing, setViewing] = useState(false);
  const number = numbers(locale);

  useWhenReady(list.data ? listId : undefined, (opened) => {
    if (preferences.data?.lastListId !== opened) updatePreferences.mutate({ lastListId: opened });
  });

  if (list.isPending) return <Loading label={t("lists.title")} />;
  const detail = list.data;
  const gone = list.error instanceof TastikApiError && list.error.body.error === "list_not_found";
  if (detail === undefined || gone) {
    return (
      <ErrorState
        title={problemMessage(t, list.error)}
        retryLabel={gone ? t("app.backToLists") : t("app.retry")}
        onRetry={() => (gone ? router.dismissTo("/") : void list.refetch())}
      />
    );
  }

  const header = (
    <>
      <Stack.Screen
        options={{
          title: detail.name,
          headerRight: () => (
            <View className="flex-row items-center gap-1">
              <IconButton icon="sort" label={t("list.view")} onPress={() => setViewing(true)} />
              <IconButton
                icon="more"
                label={t("list.options")}
                onPress={() => router.push(`/lists/${listId}/edit`)}
              />
            </View>
          ),
        }}
      />
      <Text variant="quiet">
        {t(`try.kind.${detail.kind}`)} ·{" "}
        {t("try.progress", { done: detail.doneCount, total: detail.itemCount })}
      </Text>
      {detail.showTotal ? (
        <View className="flex-row items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
          <Text variant="label">{t("try.total")}</Text>
          <Text variant="title">{number(listTotal(detail.items))}</Text>
        </View>
      ) : null}
      <ListViewSheet
        listId={listId}
        preferences={detail.preferences}
        open={viewing}
        onClose={() => setViewing(false)}
      />
    </>
  );
  const footer = (
    <View className="gap-2">
      {changeFailure ? (
        <Text variant="error">{problemMessage(t, changeFailure, "lists.saveFailure")}</Text>
      ) : null}
      <AddItem listId={listId} listKind={detail.kind} />
    </View>
  );
  const items = visibleItems(detail.items, detail.preferences);
  const empty =
    items.length > 0 ? null : (
      <EmptyState title={detail.items.length === 0 ? t("list.empty") : t("list.allHidden")} />
    );

  if (detail.kind === "kanban") {
    return (
      <ListScreen
        entries={[items]}
        keyOf={() => "board"}
        render={(shown) => (empty ? <>{empty}</> : <Board items={shown} />)}
        header={header}
        footer={footer}
      />
    );
  }
  return (
    <ListScreen
      entries={items.length ? [items] : []}
      keyOf={() => "rows"}
      render={(shown) => (
        <Rows>
          {shown.map((item, index) => (
            <ItemRow
              key={item.id}
              item={item}
              last={index === shown.length - 1}
              hideCheckbox={detail.hideCheckboxes}
            />
          ))}
        </Rows>
      )}
      header={header}
      footer={footer}
      empty={empty}
    />
  );
}
