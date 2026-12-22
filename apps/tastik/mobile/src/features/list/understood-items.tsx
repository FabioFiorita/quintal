import { costOf, type NewItem } from "@tastik/contracts";
import { itemPrices, numbers } from "@tastik/i18n";
import { useRef } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import { Button, Enter, Text, useLanguage } from "../../ui/index.ts";

export function saysMoreThanItsText(items: readonly NewItem[]) {
  return (
    items.length > 1 ||
    items.some(
      ({ count = 1, amount = 0, notes, url }) => count !== 1 || amount !== 0 || notes || url,
    )
  );
}

export function UnderstoodItems({
  items,
  onAsOne,
}: {
  items: readonly NewItem[];
  onAsOne: () => void;
}) {
  const { t, locale } = useLanguage();
  const rows = useRef<ScrollViewInstance>(null);
  const number = numbers(locale);
  const money = numbers(locale, "amount");
  const total = items.reduce((sum, item) => sum + costOf({ amount: 0, ...item }), 0);

  return (
    <>
      {items.length > 1 ? (
        <View className="min-h-12 flex-row items-center justify-between gap-3 pt-1 pr-2 pl-4">
          <View accessibilityLiveRegion="polite" className="shrink flex-row items-center gap-3">
            <Text variant="quiet">{t("capture.count", { number: number(items.length) })}</Text>
            {total === 0 ? null : <Text variant="label">{money(total)}</Text>}
          </View>
          <Button size="compact" kind="secondary" label={t("capture.asOne")} onPress={onAsOne} />
        </View>
      ) : null}
      <ScrollView
        ref={rows}
        className="max-h-48"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => rows.current?.scrollToEnd({ animated: true })}
      >
        {items.map((item, index) => (
          <Enter key={index} duration={220}>
            <UnderstoodItem
              item={item}
              value={
                item.kind === "stepper"
                  ? number(item.count ?? 1)
                  : item.amount === undefined
                    ? undefined
                    : itemPrices(locale)({ amount: item.amount, count: item.count })
              }
            />
          </Enter>
        ))}
      </ScrollView>
    </>
  );
}

function UnderstoodItem({ item, value }: { item: NewItem; value?: string }) {
  const more = item.notes ?? item.url;
  return (
    <View
      accessible
      accessibilityLabel={[item.name, value, more].filter(Boolean).join(", ")}
      className="mx-4 min-h-11 flex-row items-center gap-3 border-b border-border py-1.5"
    >
      <View className="flex-1">
        <Text lines={1}>{item.name}</Text>
        {more ? (
          <Text variant="quiet" lines={1}>
            {more}
          </Text>
        ) : null}
      </View>
      {value === undefined ? null : <Text variant="amount">{value}</Text>}
    </View>
  );
}
