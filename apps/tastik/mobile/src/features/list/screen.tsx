import { numbers } from "@tastik/i18n";
import {
  TastikApiError,
  listTotal,
  taggedWith,
  tagSections,
  useItemChangeFailure,
  useList,
  usePreferences,
  useUpdatePreferences,
  visibleItems,
} from "@tastik/client";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  Choice,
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
import { stillSelected, toggled } from "./list-actions.ts";
import { ListMenu } from "./list-menu.tsx";
import { ItemRow, SelectableRow } from "./rows.tsx";
import { SelectBar } from "./select-bar.tsx";
import { ListViewSheet } from "./view-sheet.tsx";

const allItems = "all";

export function ListDetailScreen({ listId, tagId }: { listId: string; tagId?: string }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const list = useList(listId);
  const changeFailure = useItemChangeFailure(listId);
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const [viewing, setViewing] = useState(false);
  const [filterId, setFilterId] = useState(tagId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selection, setSelection] = useState<ReadonlySet<string>>();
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

  const filter = detail.tags.some((tag) => tag.id === filterId) ? filterId : undefined;
  const items = taggedWith(visibleItems(detail.items, detail.preferences), filter);
  const selected = selection ? stillSelected(selection, items) : undefined;
  const header = (
    <>
      <Stack.Screen
        options={{
          title: selected ? t("bulk.count", { selected: selected.length }) : detail.name,
          headerRight: () =>
            selected ? (
              <IconButton
                icon="close"
                label={t("list.cancel")}
                onPress={() => setSelection(undefined)}
              />
            ) : (
              <View className="flex-row items-center gap-1">
                <IconButton icon="sort" label={t("list.view")} onPress={() => setViewing(true)} />
                <IconButton icon="more" label={t("bulk.menu")} onPress={() => setMenuOpen(true)} />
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
      {detail.tags.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
        >
          <Choice
            label={t("tags.filter")}
            value={filter ?? allItems}
            onChange={(value) => setFilterId(value === allItems ? undefined : value)}
            options={[
              { value: allItems, label: t("tags.all") },
              ...detail.tags.map((tag) => ({ value: tag.id, label: tag.name })),
            ]}
          />
        </ScrollView>
      ) : null}
      <ListViewSheet
        listId={listId}
        preferences={detail.preferences}
        open={viewing}
        onClose={() => setViewing(false)}
      />
      <ListMenu
        detail={detail}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onSelect={() => setSelection(new Set())}
      />
    </>
  );
  const footer = (
    <View className="gap-2">
      {changeFailure ? (
        <Text variant="error">{problemMessage(t, changeFailure, "lists.saveFailure")}</Text>
      ) : null}
      {selected ? (
        <SelectBar detail={detail} itemIds={selected} onDone={() => setSelection(undefined)} />
      ) : (
        <AddItem listId={listId} listKind={detail.kind} tagId={filter} />
      )}
    </View>
  );
  const empty =
    items.length > 0 ? null : (
      <EmptyState
        title={
          detail.items.length === 0
            ? t("list.empty")
            : filter
              ? t("tags.noMatches")
              : t("list.allHidden")
        }
      />
    );

  if (detail.kind === "kanban" && !selected) {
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
  const sections = tagSections(items, detail.tags);
  const grouped = sections.some((section) => section.tag !== null);
  return (
    <ListScreen
      entries={sections}
      keyOf={(section) => section.tag?.id ?? "untagged"}
      render={(section) => (
        <View className="gap-2">
          {grouped ? <Text variant="label">{section.tag?.name ?? t("tags.none")}</Text> : null}
          <Rows>
            {section.items.map((item, index) =>
              selection ? (
                <SelectableRow
                  key={item.id}
                  item={item}
                  last={index === section.items.length - 1}
                  selected={selection.has(item.id)}
                  onToggle={() => setSelection(toggled(selection, item.id))}
                />
              ) : (
                <ItemRow
                  key={item.id}
                  item={item}
                  last={index === section.items.length - 1}
                  hideCheckbox={detail.hideCheckboxes}
                />
              ),
            )}
          </Rows>
        </View>
      )}
      header={header}
      footer={footer}
      empty={empty}
    />
  );
}
