import { numbers } from "@tastik/i18n";
import {
  addedByName,
  isListGone,
  taggedWith,
  tagSections,
  useIsOffline,
  useItemChangeFailure,
  useList,
  useLists,
  useV4ActiveLists,
  v4Editing,
  placement,
  useMoveItem,
  usePreferences,
  useSession,
  useUpdatePreferences,
  visibleItems,
  useRefreshLists,
} from "@tastik/client";
import { listTotal, stages, tickedTotal, type Item } from "@tastik/contracts";
import { Stack, useNavigation, usePreventRemove, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  AddedRow,
  Choice,
  EmptyState,
  ErrorState,
  IconButton,
  ListScreen,
  Loading,
  ReorderScreen,
  Rows,
  Text,
  useLanguage,
  useWhenReady,
} from "../../ui/index.ts";
import { changeProblem, problemMessage } from "../lists/problems.ts";
import { NotSavedYet, OfflineNote } from "../offline/note.tsx";
import { MadeListNote } from "../onboarding/made-note.tsx";
import { ReadOnlyNote } from "../paywall/read-only-note.tsx";
import { AddItem } from "./add-item.tsx";
import { stillSelected, toggled } from "./list-actions.ts";
import { ListMenu } from "./list-menu.tsx";
import { ItemRow, SelectableRow } from "./rows.tsx";
import { SelectBar } from "./select-bar.tsx";
import { ListViewSheet } from "./view-sheet.tsx";

const allItems = "all";

export function ListDetailScreen({
  listId,
  tagId,
  started = false,
  adding = false,
  onAdding,
}: {
  listId: string;
  tagId?: string;
  started?: boolean;
  adding?: boolean;
  onAdding?: () => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const navigation = useNavigation();
  const list = useList(listId);
  const active = useV4ActiveLists().data;
  const lists = useLists().data;
  const me = useSession().data?.account.id;
  const changeFailure = changeProblem(t, useItemChangeFailure(listId));
  const offline = useIsOffline();
  const preferences = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const moveItem = useMoveItem();
  const refresh = useRefreshLists();
  const [viewing, setViewing] = useState(false);
  const [filterId, setFilterId] = useState(tagId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuProblem, setMenuProblem] = useState<string>();
  const [selection, setSelection] = useState<ReadonlySet<string>>();
  const [added, setAdded] = useState<string>();
  const number = numbers(locale);

  useWhenReady(list.data ? listId : undefined, (opened) => {
    if (preferences.data?.lastListId !== opened) updatePreferences.mutate({ lastListId: opened });
  });
  usePreventRemove(selection !== undefined, ({ data }) => {
    setSelection(undefined);
    if (data.action.type === "REPLACE") navigation.dispatch(data.action);
  });

  if (list.isPending && offline) return <NotSavedYet />;
  if (list.isPending) return <Loading label={t("lists.title")} />;
  const detail = list.data;
  const gone = isListGone(list.error);
  if (detail === undefined || gone) {
    return (
      <ErrorState
        title={problemMessage(t, list.error)}
        retryLabel={gone ? t("app.backToLists") : t("app.retry")}
        onRetry={() => (gone ? router.dismissTo("/") : void list.refetch())}
      />
    );
  }

  const free = v4Editing(active, lists ?? [], detail);
  const filter = detail.tags.some((tag) => tag.id === filterId) ? filterId : undefined;
  const items = taggedWith(visibleItems(detail.items, detail.preferences), filter);
  const selected = selection ? stillSelected(selection, items) : undefined;
  const header = (
    <>
      <Stack.Screen
        options={{
          title: selected ? t("bulk.count", { selected: selected.length }) : detail.name,
          headerBackVisible: !selected,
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
      <OfflineNote />
      <ReadOnlyNote detail={detail} />
      {started ? <MadeListNote /> : null}
      {detail.itemCount === 0 ? null : (
        <Text variant="quiet">
          {t("try.progress", { done: detail.doneCount, total: detail.itemCount })}
        </Text>
      )}
      {detail.showTotal ? <ListTotal items={detail.items} /> : null}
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
      <ListViewSheet detail={detail} open={viewing} onClose={() => setViewing(false)} />
      <ListMenu
        detail={detail}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onSelect={() => setSelection(new Set())}
        onProblem={setMenuProblem}
      />
    </>
  );
  const footer = (
    <View className="gap-2">
      {changeFailure ? <Text variant="error">{changeFailure}</Text> : null}
      {menuProblem ? <Text variant="error">{menuProblem}</Text> : null}
      {selected ? (
        <SelectBar detail={detail} itemIds={selected} onDone={() => setSelection(undefined)} />
      ) : free === "full" ? (
        <Text variant="quiet">{t("v4Free.full")}</Text>
      ) : free === "inactive" || free === "reduce" ? null : (
        <AddItem
          key={JSON.stringify([me, listId])}
          listId={listId}
          listKind={detail.kind}
          tagId={filter}
          hasTags={detail.tags.length > 0}
          onAdded={setAdded}
          opened={adding}
          onOpened={onAdding}
        />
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

  const sections = tagSections(items, detail.tags);
  const grouped = sections.some((section) => section.tag !== null);
  const manual = detail.preferences.itemSort.by === "manual";
  const board = detail.kind === "kanban";
  if ((manual || board) && !selection) {
    const reorder = (shown: readonly string[], from: number, to: number) => {
      const dragged = shown[from];
      if (dragged === undefined) return;
      const rest = shown.filter((_, index) => index !== from);
      const next = [...rest.slice(0, to), dragged, ...rest.slice(to)];
      const moved = placement(
        detail.items.map((item) => item.id),
        shown,
        next,
        detail.preferences.itemSort.ascending,
      );
      if (moved) moveItem.mutate({ listId, ...moved });
    };
    const tagNames = new Map<string | null, string>(detail.tags.map((tag) => [tag.id, tag.name]));
    const groups = board
      ? stageGroups(items).map((group) => ({
          ...group,
          title: t(`try.stage.${group.key}`),
          count: number(group.entries.length),
        }))
      : sections.map((section) => ({
          key: section.tag?.id ?? "untagged",
          title: grouped && !filter ? (section.tag?.name ?? t("tags.none")) : undefined,
          entries: section.items,
        }));
    return (
      <ReorderScreen
        groups={groups}
        keyOf={(item) => item.id}
        onReorder={(group, from, to) =>
          reorder(
            group.entries.map((item) => item.id),
            from,
            to,
          )
        }
        render={(item, group) => (
          <AddedRow added={item.id === added} onShown={() => setAdded(undefined)}>
            <ItemRow
              item={item}
              hideCheckbox={detail.hideCheckboxes}
              draggable={manual && group.entries.length > 1}
              stageHeading={board}
              tag={board && !filter ? tagNames.get(item.tagId) : undefined}
              addedBy={addedByName(detail, item, me)}
            />
          </AddedRow>
        )}
        onRefresh={refresh}
        header={header}
        footer={footer}
        empty={empty}
      />
    );
  }
  return (
    <ListScreen
      entries={sections}
      onRefresh={refresh}
      keyOf={(section) => section.tag?.id ?? "untagged"}
      render={(section) => (
        <View className="gap-2">
          {grouped && !filter ? (
            <Text variant="label">{section.tag?.name ?? t("tags.none")}</Text>
          ) : null}
          <Rows>
            {section.items.map((item) =>
              selection ? (
                <SelectableRow
                  key={item.id}
                  item={item}
                  selected={selection.has(item.id)}
                  onToggle={() => setSelection(toggled(selection, item.id))}
                />
              ) : (
                <AddedRow
                  key={item.id}
                  added={item.id === added}
                  onShown={() => setAdded(undefined)}
                >
                  <ItemRow
                    item={item}
                    hideCheckbox={detail.hideCheckboxes}
                    addedBy={addedByName(detail, item, me)}
                  />
                </AddedRow>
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

function ListTotal({ items }: { items: readonly Item[] }) {
  const { t, locale } = useLanguage();
  const amount = numbers(locale, "amount");
  const ticked = tickedTotal(items);
  return (
    <View className="gap-1 rounded-2xl border border-border bg-card px-4 py-3">
      {ticked === undefined ? null : (
        <View className="flex-row items-center justify-between">
          <Text variant="quiet">{t("list.ticked")}</Text>
          <Text variant="amount">{amount(ticked)}</Text>
        </View>
      )}
      <View className="flex-row items-center justify-between">
        <Text variant="label">{t(ticked === undefined ? "try.total" : "list.left")}</Text>
        <Text variant="title">{amount(listTotal(items))}</Text>
      </View>
    </View>
  );
}

function stageGroups(items: readonly Item[]) {
  if (items.length === 0) return [];
  return stages.map((stage) => ({
    key: stage,
    entries: items.filter((item) => item.kind === "kanban" && item.stage === stage),
  }));
}
