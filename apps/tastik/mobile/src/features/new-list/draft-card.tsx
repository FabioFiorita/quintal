import { itemFromDraft, newListDefaults, type ListDraft } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { View } from "react-native";
import { Enter, ListMark, Text, useLanguage } from "../../ui/index.ts";
import { itemValue } from "../lists/item-value.ts";

export function DraftCard({ list }: { list: ListDraft }) {
  const { t, locale } = useLanguage();
  const count = t("capture.count", { number: numbers(locale)(list.items.length) });
  return (
    <View className="rounded-3xl border border-border bg-card px-4 pt-3 pb-1">
      <View className="flex-row items-center gap-3 pb-2">
        <ListMark icon={list.icon} color={newListDefaults.color} size="small" />
        <View className="flex-1">
          <Text variant="name">{list.name}</Text>
          <Text variant="quiet">{t(`try.kind.${list.kind}`)}</Text>
        </View>
        <Text variant="label">{count}</Text>
      </View>
      {list.items.map((draft, index) => {
        const value = itemValue(locale, itemFromDraft(list.kind, draft));
        return (
          <Enter key={index} duration={220}>
            <View
              accessible
              accessibilityLabel={[draft.name, value].filter(Boolean).join(", ")}
              className="min-h-11 flex-row items-center gap-3 border-t border-border py-1.5"
            >
              <View className="flex-1">
                <Text>{draft.name}</Text>
              </View>
              {value === undefined ? null : <Text variant="amount">{value}</Text>}
            </View>
          </Enter>
        );
      })}
    </View>
  );
}
