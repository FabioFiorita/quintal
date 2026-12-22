import { listTotal, tickedTotal, type Item, type ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import { Choice, IconButton, Text, useLanguage } from "../../ui/index.ts";
import { OfflineNote } from "../offline/note.tsx";
import { MadeListNote } from "../onboarding/made-note.tsx";
import { ReadOnlyNote } from "../paywall/read-only-note.tsx";

const allItems = "all";

export function ListHeader({
  detail,
  started,
  filter,
  onFilter,
  selectedCount,
  onStopSelecting,
  onView,
  onMenu,
}: {
  detail: ListDetail;
  started: boolean;
  filter: string | undefined;
  onFilter: (tagId: string | undefined) => void;
  selectedCount: number | undefined;
  onStopSelecting: () => void;
  onView: () => void;
  onMenu: () => void;
}) {
  const { t } = useLanguage();
  const selecting = selectedCount !== undefined;
  return (
    <>
      <Stack.Screen
        options={{
          title: selecting ? t("bulk.count", { selected: selectedCount }) : detail.name,
          headerBackVisible: !selecting,
          headerRight: () =>
            selecting ? (
              <IconButton icon="close" label={t("list.cancel")} onPress={onStopSelecting} />
            ) : (
              <View className="flex-row items-center gap-1">
                <IconButton icon="sort" label={t("list.view")} onPress={onView} />
                <IconButton icon="more" label={t("bulk.menu")} onPress={onMenu} />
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
            onChange={(value) => onFilter(value === allItems ? undefined : value)}
            options={[
              { value: allItems, label: t("tags.all") },
              ...detail.tags.map((tag) => ({ value: tag.id, label: tag.name })),
            ]}
          />
        </ScrollView>
      ) : null}
    </>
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
