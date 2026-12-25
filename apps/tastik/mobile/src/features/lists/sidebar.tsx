import { sortedLists, useLists, searchResultKey, searchResultWords } from "@tastik/client";
import type { List, SearchResult } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import {
  Icon,
  IconButton,
  ListMark,
  MenuSheet,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { ReadOnlyNote } from "../paywall/read-only-note.tsx";
import { useSearchResults } from "../search/results.ts";
import { Invitations } from "../sharing/invitations.tsx";
import { useListsInView } from "./shared-view.tsx";
import { useListSort, useListSortMenu } from "./sort-menu.ts";

interface OpenedInPlace {
  readonly openListId: string | undefined;
  readonly onOpened: () => void;
}

type SidebarEntry =
  | { readonly key: string; readonly list: List }
  | { readonly key: string; readonly result: SearchResult };

export function ListsSidebar(opened: OpenedInPlace) {
  const { t } = useLanguage();
  const lists = useLists().data ?? [];
  const sort = useListSort();
  const { visible, choice, nothing } = useListsInView(lists);
  const [text, setText] = useState("");
  const sortMenu = useListSortMenu();
  const [sorting, setSorting] = useState(false);
  const searching = text.trim() !== "";
  const { results, more, message } = useSearchResults(text);
  const header = (
    <View className="gap-3 px-2 pb-2">
      <View className="flex-row items-center justify-between">
        <Text variant="title">{t("lists.title")}</Text>
        <IconButton
          icon="sort"
          tone="quiet"
          label={t("lists.sort")}
          onPress={() => setSorting(true)}
        />
      </View>
      <TextField
        label={t("search.label")}
        hideLabel
        value={text}
        onChange={setText}
        placeholder={t("search.everything")}
        trailing={
          searching ? (
            <IconButton icon="close" label={t("list.cancel")} onPress={() => setText("")} />
          ) : (
            <View pointerEvents="none" className="size-10 items-center justify-center">
              <Icon name="search" tone="quiet" />
            </View>
          )
        }
      />
      {searching ? null : (
        <>
          <ReadOnlyNote besideList />
          <Invitations />
          {choice}
          {visible.length === 0 && nothing ? <Text variant="quiet">{nothing}</Text> : null}
        </>
      )}
    </View>
  );
  const note = message ?? (more ? t("search.more") : undefined);
  const rows: SidebarEntry[] = searching
    ? results.map((result) => ({ key: searchResultKey(result), result }))
    : sortedLists(visible, sort).map((list) => ({ key: list.id, list }));
  return (
    <>
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item: row }) =>
          "list" in row ? (
            <SidebarList list={row.list} {...opened} />
          ) : (
            <FoundRow result={row.result} {...opened} />
          )
        }
        ListHeaderComponent={header}
        ListFooterComponent={
          searching && note ? (
            <View className="px-2 pt-1">
              <Text variant="quiet">{note}</Text>
            </View>
          ) : undefined
        }
        className="flex-1"
        contentContainerClassName="gap-0.5 p-2 pb-6"
        contentInsetAdjustmentBehavior="automatic"
      />
      <MenuSheet
        title={t("lists.sort")}
        sections={sortMenu}
        open={sorting}
        onClose={() => setSorting(false)}
      />
    </>
  );
}

function useOpenInPlace({ openListId, onOpened }: OpenedInPlace) {
  const router = useRouter();
  return (listId: string, tag?: string) => {
    onOpened();
    if (openListId === undefined) {
      router.navigate({ pathname: "/lists/[listId]", params: { listId, tag } });
    } else if (openListId !== listId || tag !== undefined) {
      router.setParams({ listId, tag, started: undefined, add: undefined });
    }
  };
}

function FoundRow({ result, ...opened }: OpenedInPlace & { result: SearchResult }) {
  const { t } = useLanguage();
  const { title, detail } = searchResultWords(t, result);
  const router = useRouter();
  const open = useOpenInPlace(opened);
  const { list } = result;
  return (
    <SidebarRow
      list={list}
      title={title}
      detail={detail}
      onPress={() => {
        open(list.id, result.match === "tag" ? result.tag.id : undefined);
        if (result.match === "item") router.navigate(`/lists/${list.id}/items/${result.item.id}`);
      }}
    />
  );
}

function SidebarList({ list, ...opened }: OpenedInPlace & { list: List }) {
  const { locale } = useLanguage();
  const open = useOpenInPlace(opened);
  const left = list.itemCount - list.doneCount;
  return (
    <SidebarRow
      list={list}
      title={list.name}
      selected={list.id === opened.openListId}
      count={left === 0 ? undefined : numbers(locale)(left)}
      onPress={() => open(list.id)}
    />
  );
}

function SidebarRow({
  list,
  title,
  detail,
  selected = false,
  count,
  onPress,
}: {
  list: Pick<List, "icon" | "color">;
  title: string;
  detail?: string;
  selected?: boolean;
  count?: string;
  onPress: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("lists.open", { name: title })}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-3 rounded-2xl px-2 py-1.5 ${selected ? "bg-selected/15 dark:bg-selected/25" : "active:bg-muted"}`}
    >
      <ListMark icon={list.icon} color={list.color} size="small" />
      <View className="flex-1">
        <Text lines={1}>{title}</Text>
        {detail ? (
          <Text variant="quiet" lines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {count === undefined ? null : <Text variant="quiet">{count}</Text>}
    </Pressable>
  );
}
