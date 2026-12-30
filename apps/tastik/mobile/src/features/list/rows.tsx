import { itemPrices, numbers } from "@tastik/i18n";
import { useChangeItem, useDeleteItem, useMoveItem, type Selection } from "@tastik/client";
import { firstNoteLine, isDone, limits, linkHost, type Item } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Checkbox,
  DragHandle,
  Grip,
  HoldMenu,
  HoldMenuLink,
  Pill,
  Row,
  Stepper,
  SwipeRow,
  Text,
  TextLink,
  Tick,
  useLanguage,
} from "../../ui/index.ts";
import { TagPill } from "../tags/tag-pill.tsx";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { useRowMenu } from "./item-menu.tsx";
import { StageCircle } from "./stage-circle.tsx";

export function ItemRow({
  item,
  hideCheckbox,
  draggable = false,
  onBoard = false,
  tag,
  addedBy,
}: {
  item: Item;
  hideCheckbox: boolean;
  draggable?: boolean;
  onBoard?: boolean;
  tag?: string;
  addedBy?: string;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { haptics } = useIntegrations();
  const change = useChangeItem(item);
  const moveItem = useMoveItem();
  const menu = useRowMenu(item);
  const deleteItem = useDeleteItem();
  const number = numbers(locale);
  const firstNote = firstNoteLine(item.notes);
  const href = `/lists/${item.listId}/items/${item.id}` as const;
  const editLabel = t("list.editItem", { name: item.name });
  const bare = hideCheckbox && item.kind !== "kanban";

  return (
    <SwipeRow
      actions={[
        {
          label: t("item.delete"),
          danger: true,
          onPress: () => deleteItem.mutate({ listId: item.listId, itemId: item.id }),
        },
      ]}
    >
      <View className="border-b border-border bg-card">
        <HoldMenu
          href={href}
          title={item.name}
          sections={menu}
          className="overflow-hidden rounded-2xl bg-card"
        >
          <View className="-mb-px">
            <Row>
              {item.kind === "kanban" ? (
                <StageCircle
                  name={item.name}
                  stage={item.stage}
                  onAdvance={(stage) => {
                    haptics.tap("tick");
                    if (onBoard) {
                      moveItem.mutate({
                        listId: item.listId,
                        itemId: item.id,
                        move: { before: null, stage },
                      });
                    } else change({ stage });
                  }}
                />
              ) : hideCheckbox ? null : (
                <Checkbox
                  checked={item.done}
                  label={item.name}
                  onChange={(done) => {
                    haptics.tap("tick");
                    change({ done });
                  }}
                />
              )}
              <View className={`flex-1 self-stretch ${bare ? "pl-1" : ""}`}>
                <HoldMenuLink
                  label={tag ? `${editLabel}, ${tag}` : editLabel}
                  className="-mx-2 flex-1 justify-center px-2 py-2"
                >
                  <Text struck={isDone(item)} lines={3}>
                    {item.name}
                  </Text>
                  {item.kind === "kanban" && !onBoard ? (
                    <Text variant="quiet" lines={1}>
                      {t(`try.stage.${item.stage}`)}
                    </Text>
                  ) : null}
                  {tag ? <TagPill name={tag} /> : null}
                  {firstNote ? (
                    <Text variant="quiet" lines={1}>
                      {firstNote}
                    </Text>
                  ) : null}
                  {addedBy ? (
                    <Text variant="quiet" lines={2}>
                      {t("sharing.addedBy", { name: addedBy })}
                    </Text>
                  ) : null}
                </HoldMenuLink>
                {item.url ? (
                  <TextLink
                    label={linkHost(item.url)}
                    accessibilityLabel={t("item.openLink", { host: linkHost(item.url) })}
                    url={item.url}
                  />
                ) : null}
              </View>
              <AttachmentBadge listId={item.listId} itemId={item.id} />
              {item.kind === "stepper" ? (
                <Stepper
                  value={item.count}
                  display={number(item.count)}
                  step={item.step}
                  min={0}
                  max={limits.count}
                  fewerLabel={t("try.fewer", { name: item.name })}
                  moreLabel={t("try.more", { name: item.name })}
                  onChange={(count) => {
                    haptics.tap("step");
                    change({ count });
                  }}
                />
              ) : null}
              {item.kind === "calculator" ? (
                <Pill
                  label={itemPrices(locale)(item)}
                  accessibilityLabel={t("list.amountOf", {
                    name: item.name,
                    amount: itemPrices(locale)(item),
                  })}
                  onPress={() => router.navigate(href)}
                />
              ) : null}
              {draggable ? <Grip /> : null}
            </Row>
          </View>
        </HoldMenu>
        {draggable ? (
          <View className="absolute inset-y-0 right-3 justify-center">
            <DragHandle label={t("list.reorder", { name: item.name })} />
          </View>
        ) : null}
      </View>
    </SwipeRow>
  );
}

export function SelectableRow({ item, selection }: { item: Item; selection: Selection }) {
  const { t } = useLanguage();
  const selected = selection.has(item);
  return (
    <Row
      label={t("bulk.selectItem", { name: item.name })}
      checked={selected}
      onPress={() => selection.toggle(item)}
    >
      <Tick ticked={selected} />
      <View className="flex-1 py-2">
        <Text struck={isDone(item)} lines={2}>
          {item.name}
        </Text>
      </View>
    </Row>
  );
}
