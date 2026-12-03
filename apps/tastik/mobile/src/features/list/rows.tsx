import { numbers } from "@tastik/i18n";
import { isDone, useMoveItem, useUpdateItem } from "@tastik/client";
import { limits, stages, type Item, type Stage } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Checkbox, Pill, Row, Stepper, Text, useLanguage } from "../../ui/index.ts";

export function nextStage(stage: Stage): Stage {
  return stages[(stages.indexOf(stage) + 1) % stages.length]!;
}

export function ItemRow({
  item,
  last,
  hideCheckbox,
}: {
  item: Item;
  last: boolean;
  hideCheckbox: boolean;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const updateItem = useUpdateItem();
  const moveItem = useMoveItem();
  const number = numbers(locale);
  const change = (changes: Parameters<typeof updateItem.mutate>[0]["changes"]) =>
    updateItem.mutate({ listId: item.listId, itemId: item.id, changes });
  const edit = () => router.push(`/lists/${item.listId}/items/${item.id}`);

  return (
    <Row last={last} label={t("list.editItem", { name: item.name })} onPress={edit}>
      {item.kind === "kanban" ? (
        hideCheckbox ? null : (
          <View className="size-11" />
        )
      ) : hideCheckbox ? null : (
        <Checkbox checked={item.done} label={item.name} onChange={(done) => change({ done })} />
      )}
      <View className={`flex-1 py-2 ${hideCheckbox ? "pl-1" : ""}`}>
        <Text struck={item.kind !== "kanban" && isDone(item)} lines={3}>
          {item.name}
        </Text>
      </View>
      {item.kind === "stepper" ? (
        <Stepper
          value={item.count}
          display={number(item.count)}
          step={item.step}
          min={0}
          max={limits.count}
          fewerLabel={t("try.fewer", { name: item.name })}
          moreLabel={t("try.more", { name: item.name })}
          onChange={(count) => change({ count })}
        />
      ) : null}
      {item.kind === "calculator" ? (
        <Pill
          label={number(item.amount)}
          accessibilityLabel={t("list.editItem", { name: item.name })}
          onPress={edit}
        />
      ) : null}
      {item.kind === "kanban" ? (
        <Pill
          label={t(`try.stage.${item.stage}`)}
          accessibilityLabel={t("try.moveTo", {
            name: item.name,
            stage: t(`try.stage.${item.stage}`),
            next: t(`try.stage.${nextStage(item.stage)}`),
          })}
          onPress={() =>
            moveItem.mutate({
              listId: item.listId,
              itemId: item.id,
              move: { before: null, stage: nextStage(item.stage) },
            })
          }
        />
      ) : null}
    </Row>
  );
}
