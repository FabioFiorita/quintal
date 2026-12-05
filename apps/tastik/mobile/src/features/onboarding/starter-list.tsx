import type { RevealProps } from "@quintal/onboarding/mobile";
import { starterList, starterListWords, type TastikOnboarding } from "@tastik/client";
import { numbers } from "@tastik/i18n";
import { View } from "react-native";
import { Icon, ListMark, Rows, Text, useLanguage } from "../../ui/index.ts";

export function StarterListPreview({ answers }: RevealProps<TastikOnboarding>) {
  const { t, locale } = useLanguage();
  const list = starterList(answers);
  const words = starterListWords(t);
  const number = numbers(locale);
  const total = list.items.reduce((sum, item) => sum + ("amount" in item ? item.amount : 0), 0);
  const rows = list.items.length + (list.kind === "calculator" ? 1 : 0);

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <ListMark icon={list.icon} color={list.color} />
        <View className="flex-1">
          <Text variant="name">{words.names[list.name]}</Text>
          <Text variant="quiet">{t(`try.kind.${list.kind}`)}</Text>
        </View>
      </View>
      <Rows>
        {list.items.map((item, index) => (
          <View
            key={item.item}
            className={`min-h-12 flex-row items-center gap-3 px-4 py-2 ${index === rows - 1 ? "" : "border-b border-border"}`}
          >
            {list.kind === "simple" ? (
              <View
                className={`size-6 items-center justify-center rounded-full border-2 ${"done" in item ? "border-primary bg-primary" : "border-input"}`}
              >
                {"done" in item ? <Icon name="check" size={14} tone="onTick" bold /> : null}
              </View>
            ) : null}
            <View className="flex-1">
              <Text struck={"done" in item}>{words.items[item.item]}</Text>
            </View>
            {"count" in item ? <Text variant="amount">{number(item.count)}</Text> : null}
            {"amount" in item ? <Text variant="amount">{number(item.amount)}</Text> : null}
            {"stage" in item ? <Text variant="quiet">{t(`try.stage.${item.stage}`)}</Text> : null}
          </View>
        ))}
        {list.kind === "calculator" ? (
          <View className="min-h-12 flex-row items-center gap-3 px-4 py-2">
            <View className="flex-1">
              <Text variant="label">{t("try.total")}</Text>
            </View>
            <Text variant="amount">{number(total)}</Text>
          </View>
        ) : null}
      </Rows>
      <Text variant="quiet">{words.sharing[list.sharedWith]}</Text>
    </View>
  );
}
