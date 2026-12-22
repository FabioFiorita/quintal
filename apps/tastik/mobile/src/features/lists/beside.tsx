import { sortedLists, useLists, usePreferences } from "@tastik/client";
import { newAccountPreferences, type List } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { FlatList, Pressable, View } from "react-native";
import { ListMark, Text, useLanguage, useWideScreen } from "../../ui/index.ts";

export function ListsBeside({ openListId, children }: { openListId: string; children: ReactNode }) {
  const wide = useWideScreen();
  return (
    <View className={`flex-1 flex-row-reverse ${wide ? "bg-background" : ""}`}>
      <View className="flex-1">{children}</View>
      {wide ? <ListsSidebar openListId={openListId} /> : null}
    </View>
  );
}

function ListsSidebar({ openListId }: { openListId: string }) {
  const lists = useLists();
  const preferences = usePreferences();
  const sort = (preferences.data ?? newAccountPreferences).listSort;
  return (
    <FlatList
      keyboardShouldPersistTaps="handled"
      data={sortedLists(lists.data ?? [], sort)}
      keyExtractor={(list) => list.id}
      renderItem={({ item }) => <SidebarList list={item} open={item.id === openListId} />}
      className="w-80 grow-0 border-r border-border"
      contentContainerClassName="gap-0.5 p-2"
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}

function SidebarList({ list, open }: { list: List; open: boolean }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const left = list.itemCount - list.doneCount;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("lists.open", { name: list.name })}
      accessibilityState={{ selected: open }}
      onPress={() => {
        if (!open) {
          router.setParams({
            listId: list.id,
            tag: undefined,
            started: undefined,
            add: undefined,
          });
        }
      }}
      className={`flex-row items-center gap-3 rounded-xl px-2 py-1.5 ${open ? "bg-selected/15 dark:bg-selected/25" : "active:bg-muted"}`}
    >
      <ListMark icon={list.icon} color={list.color} size="small" />
      <View className="flex-1">
        <Text lines={1}>{list.name}</Text>
      </View>
      {left === 0 ? null : <Text variant="quiet">{numbers(locale)(left)}</Text>}
    </Pressable>
  );
}
