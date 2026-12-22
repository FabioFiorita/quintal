import { numbers } from "@tastik/i18n";
import { useMoveItem, useUpdateItem } from "@tastik/client";
import { isDone, limits, type Item } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Checkbox,
  DragHandle,
  Pill,
  Row,
  Stepper,
  SwipeRow,
  Text,
  TextLink,
  useLanguage,
} from "../../ui/index.ts";
import { linkHost } from "../edit-item/draft.ts";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { ItemMenu, useAskToDeleteItem } from "./item-menu.tsx";
import { StageCircle } from "./stage-circle.tsx";

export function ItemRow({
  item,
  hideCheckbox,
  draggable = false,
  stageHeading = false,
  tag,
  addedBy,
}: {
  item: Item;
  hideCheckbox: boolean;
  draggable?: boolean;
  stageHeading?: boolean;
  tag?: string;
  addedBy?: string;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { haptics } = useIntegrations();
  const updateItem = useUpdateItem();
  const moveItem = useMoveItem();
  const [menuOpen, setMenuOpen] = useState(false);
  const askToDelete = useAskToDeleteItem(item);
  const number = numbers(locale);
  const firstNote = item.notes.split("\n").find((line) => line.trim() !== "");
  const change = (changes: Parameters<typeof updateItem.mutate>[0]["changes"]) =>
    updateItem.mutate({ listId: item.listId, itemId: item.id, changes });
  const edit = () => router.navigate(`/lists/${item.listId}/items/${item.id}`);
  const editLabel = t("list.editItem", { name: item.name });
  const bare = hideCheckbox && item.kind !== "kanban";

  return (
    <SwipeRow actions={[{ label: t("item.delete"), danger: true, onPress: askToDelete }]}>
      <View className="bg-card">
        <Row>
          {item.kind === "kanban" ? (
            <StageCircle
              name={item.name}
              stage={item.stage}
              onAdvance={(stage) => {
                haptics.tap("tick");
                moveItem.mutate({
                  listId: item.listId,
                  itemId: item.id,
                  move: { before: null, stage },
                });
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tag ? `${editLabel}, ${tag}` : editLabel}
              onPress={edit}
              onLongPress={() => setMenuOpen(true)}
              className="flex-1 justify-center py-2"
            >
              <Text struck={isDone(item)} lines={3}>
                {item.name}
              </Text>
              {item.kind === "kanban" && !stageHeading ? (
                <Text variant="quiet" lines={1}>
                  {t(`try.stage.${item.stage}`)}
                </Text>
              ) : null}
              {tag ? (
                <View className="my-0.5 self-start rounded-full bg-muted px-2.5">
                  <Text variant="quiet" lines={1}>
                    {tag}
                  </Text>
                </View>
              ) : null}
              {firstNote ? (
                <Text variant="quiet" lines={1}>
                  {firstNote}
                </Text>
              ) : null}
              {addedBy ? (
                <Text variant="quiet" lines={1}>
                  {t("sharing.addedBy", { name: addedBy })}
                </Text>
              ) : null}
            </Pressable>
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
              label={numbers(locale, "amount")(item.amount)}
              accessibilityLabel={t("list.amountOf", {
                name: item.name,
                amount: numbers(locale, "amount")(item.amount),
              })}
              onPress={edit}
            />
          ) : null}
          {draggable ? <DragHandle label={t("list.reorder", { name: item.name })} /> : null}
          <ItemMenu item={item} open={menuOpen} onClose={() => setMenuOpen(false)} />
        </Row>
      </View>
    </SwipeRow>
  );
}

export function SelectableRow({
  item,
  selected,
  onToggle,
}: {
  item: Item;
  selected: boolean;
  onToggle: () => void;
}) {
  const { t } = useLanguage();
  const label = t("bulk.selectItem", { name: item.name });
  return (
    <Row label={label} onPress={onToggle}>
      <Checkbox checked={selected} label={label} onChange={onToggle} />
      <View className="flex-1 py-2">
        <Text struck={isDone(item)} lines={2}>
          {item.name}
        </Text>
      </View>
    </Row>
  );
}
