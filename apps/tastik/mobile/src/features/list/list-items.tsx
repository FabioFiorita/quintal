import {
  addedByName,
  placement,
  tagSections,
  useMoveItem,
  useRefreshLists,
  useSession,
} from "@tastik/client";
import { stages, type Item, type ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  AddedRow,
  ListScreen,
  ReorderScreen,
  Rows,
  Text,
  useLanguage,
  useWideScreen,
} from "../../ui/index.ts";
import { reordered, toggled } from "./list-actions.ts";
import { ItemRow, SelectableRow } from "./rows.tsx";

interface ShownItems {
  readonly detail: ListDetail;
  readonly items: readonly Item[];
  readonly filtered: boolean;
  readonly added: string | undefined;
  readonly onAddedShown: () => void;
  readonly header: ReactNode;
  readonly footer: ReactNode;
  readonly empty: ReactNode;
}

function useTagTitles({ detail, items, filtered }: ShownItems) {
  const { t } = useLanguage();
  const sections = tagSections(items, detail.tags);
  const titled = !filtered && sections.some((section) => section.tag !== null);
  return sections.map((section) => ({
    key: section.tag?.id ?? "untagged",
    title: titled ? (section.tag?.name ?? t("tags.none")) : undefined,
    entries: section.items,
  }));
}

export function ReorderableItems(props: ShownItems) {
  const { detail, items, filtered, added, onAddedShown, header, footer, empty } = props;
  const { t, locale } = useLanguage();
  const me = useSession().data?.account.id;
  const moveItem = useMoveItem();
  const refresh = useRefreshLists();
  const number = numbers(locale);
  const tagged = useTagTitles(props);
  const board = detail.kind === "kanban";
  const manual = detail.preferences.itemSort.by === "manual";
  const wide = useWideScreen();
  const tagNames = new Map<string | null, string>(detail.tags.map((tag) => [tag.id, tag.name]));
  const groups = board
    ? stageGroups(items).map((group) => ({
        ...group,
        title: t(`try.stage.${group.key}`),
        count: number(group.entries.length),
      }))
    : tagged;

  function move(shown: readonly string[], from: number, to: number) {
    const moved = placement(
      detail.items.map((item) => item.id),
      shown,
      reordered(shown, from, to),
      detail.preferences.itemSort.ascending,
    );
    if (moved) moveItem.mutate({ listId: detail.id, ...moved });
  }

  return (
    <ReorderScreen
      columns={wide && board}
      groups={groups}
      keyOf={(item) => item.id}
      onReorder={(group, from, to) =>
        move(
          group.entries.map((item) => item.id),
          from,
          to,
        )
      }
      render={(item, group) => (
        <AddedRow added={item.id === added} onShown={onAddedShown}>
          <ItemRow
            item={item}
            hideCheckbox={detail.hideCheckboxes}
            draggable={manual && group.entries.length > 1}
            stageHeading={board}
            tag={board && !filtered ? tagNames.get(item.tagId) : undefined}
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

export function SortedItems({
  selection,
  onSelect,
  ...props
}: ShownItems & {
  selection: ReadonlySet<string> | undefined;
  onSelect: (selection: ReadonlySet<string>) => void;
}) {
  const { detail, added, onAddedShown, header, footer, empty } = props;
  const me = useSession().data?.account.id;
  const refresh = useRefreshLists();
  return (
    <ListScreen
      entries={useTagTitles(props)}
      onRefresh={refresh}
      keyOf={(section) => section.key}
      render={(section) => (
        <View className="gap-2">
          {section.title === undefined ? null : <Text variant="label">{section.title}</Text>}
          <Rows>
            {section.entries.map((item) =>
              selection ? (
                <SelectableRow
                  key={item.id}
                  item={item}
                  selected={selection.has(item.id)}
                  onToggle={() => onSelect(toggled(selection, item.id))}
                />
              ) : (
                <AddedRow key={item.id} added={item.id === added} onShown={onAddedShown}>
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

function stageGroups(items: readonly Item[]) {
  if (items.length === 0) return [];
  return stages.map((stage) => ({
    key: stage,
    entries: items.filter((item) => item.kind === "kanban" && item.stage === stage),
  }));
}
