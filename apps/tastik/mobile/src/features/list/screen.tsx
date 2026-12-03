import { numbers } from "@tastik/i18n";
import {
  TastikApiError,
  listTotal,
  useItemChangeFailure,
  useList,
  usePreferences,
  useUpdatePreferences,
} from "@tastik/client";
import { Stack, useRouter } from "expo-router";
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

export function ListDetailScreen({ listId }: { listId: string }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const list = useList(listId);
  const changeFailure = useItemChangeFailure(listId);
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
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
            <IconButton
              icon="more"
              label={t("list.options")}
              onPress={() => router.push(`/lists/${listId}/edit`)}
            />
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
  const empty = detail.items.length === 0 ? <EmptyState title={t("list.empty")} /> : null;

  if (detail.kind === "kanban") {
    return (
      <ListScreen
        entries={[detail.items]}
        keyOf={() => "board"}
        render={(items) => (empty ? <>{empty}</> : <Board items={items} />)}
        header={header}
        footer={footer}
      />
    );
  }
  return (
    <ListScreen
      entries={detail.items.length ? [detail.items] : []}
      keyOf={() => "rows"}
      render={(items) => (
        <Rows>
          {items.map((item, index) => (
            <ItemRow key={item.id} item={item} last={index === items.length - 1} />
          ))}
        </Rows>
      )}
      header={header}
      footer={footer}
      empty={empty}
    />
  );
}
